"""OpenWalley local trial server. Public installations terminate HTTPS at a reverse proxy."""
import gzip
import hashlib
import hmac
import json
import os
import re
import secrets
import shutil
import sqlite3
import time
from contextlib import closing
from http.cookies import SimpleCookie
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import BoundedSemaphore, Lock
from pathlib import Path
from urllib.parse import urlsplit
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.argon2 import Argon2id

PUBLIC = Path(__file__).resolve().parents[1] / "design"
DATA = Path(os.environ.get("OW_DATA", "~/.local/share/openwalley-trial")).expanduser()
ORIGIN = os.environ.get("OW_ORIGIN", "http://localhost:8090").rstrip("/")
PORT = int(os.environ.get("OW_PORT", "8090"))
CAP = min(10000, int(os.environ.get("OW_SIGNUP_CAP", "10000")))
RESERVE = int(os.environ.get("OW_RESERVE_BYTES", str(1024**3)))
MAX_DB = int(os.environ.get("OW_DATABASE_BYTES", str(4 * 1024**3)))
MAX_VAULT = 1024 * 1024
GOOGLE_CLIENT_ID = os.environ.get("OW_GOOGLE_CLIENT_ID", "").strip()
SECURE = ORIGIN.startswith("https://")
if not SECURE and urlsplit(ORIGIN).hostname not in ("localhost", "127.0.0.1"):
    raise SystemExit("A public trial origin needs HTTPS.")
os.umask(0o077)
DATA.mkdir(parents=True, exist_ok=True)
dbfile = DATA / "trial.sqlite"
keyfile = DATA / "vault.key"
if not keyfile.exists():
    if dbfile.exists():
        raise SystemExit("Restore the original vault key before starting.")
    with keyfile.open("xb") as out:
        out.write(secrets.token_bytes(32))
cipher = AESGCM(keyfile.read_bytes())
NEON_URL = os.environ.get("OW_NEON_DATABASE_URL")
if NEON_URL:
    import psycopg

class NeonDatabase:
    def __init__(self):
        self.connection = psycopg.connect(NEON_URL, sslmode="require")
        self.execute("SET LOCAL ROLE openwalley_runtime")
        self.execute("SET LOCAL search_path TO openwalley,pg_catalog")

    def execute(self, sql, params=()):
        if sql=="BEGIN IMMEDIATE":
            # Serialize registration and its hard capacity check across workers.
            sql="SELECT pg_advisory_xact_lock(76401391)"
        return self.connection.execute(sql.replace("?","%s"),params)

    def __enter__(self):
        return self

    def __exit__(self,*args):
        return self.connection.__exit__(*args)

    def close(self):
        self.connection.close()

def connect():
    return NeonDatabase() if NEON_URL else sqlite3.connect(dbfile)

if not NEON_URL:
    with closing(sqlite3.connect(dbfile)) as db:
        db.executescript("""
          CREATE TABLE IF NOT EXISTS usage_counts(day TEXT,event TEXT,total INTEGER NOT NULL,PRIMARY KEY(day,event));
          CREATE TABLE IF NOT EXISTS users(email TEXT PRIMARY KEY, salt BLOB, password BLOB, revision INTEGER DEFAULT 0, vault BLOB);
          CREATE TABLE IF NOT EXISTS google_accounts(subject TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL REFERENCES users(email));
          CREATE TABLE IF NOT EXISTS sessions(token BLOB PRIMARY KEY,email TEXT,expires REAL);
          CREATE INDEX IF NOT EXISTS sessions_email ON sessions(email);
        """)
        db.commit()

def password_hash(password, salt):
    return Argon2id(salt=salt,length=32,iterations=3,lanes=1,memory_cost=32768).derive(password.encode())

def seal(email, revision, raw):
    nonce = secrets.token_bytes(12)
    return nonce + cipher.encrypt(nonce, raw, f"{email}:{revision}".encode())

def capacity(db):
    if NEON_URL:
        return db.execute("SELECT pg_database_size(current_database())").fetchone()[0]+2*MAX_VAULT < MAX_DB
    return shutil.disk_usage(DATA).free > RESERVE + 2*MAX_VAULT and dbfile.stat().st_size + 2*MAX_VAULT < MAX_DB

auth_slots = BoundedSemaphore(2)
attempt_lock = Lock()
attempts = {}

def allow_auth(email):
    now = time.monotonic()
    with attempt_lock:
        if len(attempts) >= 4096:
            for key, (start, _) in list(attempts.items()):
                if now - start >= 60:
                    del attempts[key]
            if len(attempts) >= 4096 and email not in attempts:
                return False
        start, count = attempts.get(email, (now, 0))
        if now - start >= 60:
            start, count = now, 0
        attempts[email] = (start, count + 1)
        return count < 12

class Problem(Exception):
    def __init__(self, status, message):
        self.status, self.message = status, message

class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):
        super().__init__(*args,directory=str(PUBLIC),**kwargs)

    def list_directory(self,path):
        self.send_error(404)

    def do_GET(self):
        if self.path == "/":
            self.send_response(302)
            self.send_header("Location","/index.html")
            self.end_headers()
        elif self.path == "/api/auth-options":
            self.send_json(200, {"googleClientId": GOOGLE_CLIENT_ID})
        elif self.path == "/trial-config.js":
            self.send_response(200)
            self.send_header("Content-Type","text/javascript")
            self.end_headers()
            self.wfile.write(b"window.openWalleyTrial = true;")
        else:
            super().do_GET()

    def send_json(self,status,data,cookie=None):
        raw=json.dumps(data,separators=(",",":")).encode()
        encodings = {item.strip().lower() for item in self.headers.get("Accept-Encoding","").split(",")}
        compressed = len(raw)>=1024 and "gzip" in encodings
        if compressed:
            raw=gzip.compress(raw,compresslevel=4)
        self.send_response(status)
        self.send_header("Vary","Accept-Encoding")
        if compressed:
            self.send_header("Content-Encoding","gzip")
        self.send_header("Content-Type","application/json")
        self.send_header("Cache-Control","no-store")
        self.send_header("Content-Length",str(len(raw)))
        if cookie:
            self.send_header("Set-Cookie",cookie)
        self.end_headers()
        self.wfile.write(raw)

    def do_POST(self):
        try:
            if self.headers.get("Origin") != ORIGIN or self.headers.get_content_type() != "application/json":
                raise Problem(403,"Use the configured app address.")
            size=int(self.headers.get("Content-Length","0"))
            if size<=0 or size>2*MAX_VAULT:
                raise Problem(413,"Request exceeds the trial size limit.")
            payload=json.loads(self.rfile.read(size))
            if not isinstance(payload,dict):
                raise Problem(400,"Invalid request.")
            is_auth = self.path in ("/api/signup","/api/login","/api/google")
            if is_auth and not auth_slots.acquire(blocking=False):
                raise Problem(429,"Sign-in is busy. Try again shortly.")
            try:
                with closing(connect()) as db, db:
                    result,cookie=self.api(db,payload)
                    event = {"/api/signup":"signup","/api/push":"upload"}.get(self.path)
                    if self.path=="/api/google" and payload.get("mode")=="signup":
                        event="google-signup-flow"
                    if event and payload.get("usage") is True:
                        db.execute("INSERT INTO usage_counts VALUES(?,?,1) ON CONFLICT(day,event) DO UPDATE SET total=usage_counts.total+1",(time.strftime("%Y-%m-%d",time.gmtime()),event))
            finally:
                if is_auth:
                    auth_slots.release()
            self.send_json(200,result,cookie)
        except Problem as ex:
            self.send_json(ex.status,{"error":ex.message})
        except (ValueError,TypeError,KeyError):
            self.send_json(400,{"error":"Invalid request."})
        except (sqlite3.Error,OSError,psycopg.Error if NEON_URL else sqlite3.Error):
            self.send_json(503,{"error":"Storage unavailable. Your device retains its local records."})

    def new_session(self,db,email,expires,attributes):
        token=secrets.token_urlsafe(32)
        db.execute("DELETE FROM sessions WHERE expires<?",(time.time(),))
        db.execute("INSERT INTO sessions VALUES(?,?,?)",(hashlib.sha256(token.encode()).digest(),email,expires))
        return {"email":email},"ow_session="+token+attributes+"; Max-Age=604800"

    def api(self,db,p):
        endpoint=self.path
        expires=int(time.time())+7*86400
        attributes="; HttpOnly; SameSite=Strict; Path=/" + ("; Secure" if SECURE else "")
        if endpoint in ("/api/signup","/api/login"):
            if not isinstance(p.get("email"),str):
                if endpoint.endswith("login"):
                    raise Problem(401,"Invalid email or password.")
                raise Problem(400,"Email required.")
            email,password=p["email"].strip().lower(),p.get("password")
            if not isinstance(password,str) or not re.fullmatch(r"[^@\s]{1,100}@[^@\s]{1,150}",email) or not 12<=len(password)<=256:
                if endpoint.endswith("login"): raise Problem(401,"Invalid email or password.")
                raise Problem(400,"Enter an email and a password of 12–256 characters.")
            if not allow_auth(email):
                raise Problem(429,"Too many attempts. Try again in a minute.")
            db.execute("BEGIN IMMEDIATE")
            if endpoint.endswith("signup"):
                if not capacity(db) or db.execute("SELECT count(*) FROM users").fetchone()[0]>=CAP:
                    raise Problem(503,"Hosted signup is paused. You can continue locally.")
                salt=secrets.token_bytes(16)
                if db.execute("SELECT 1 FROM users WHERE email=?",(email,)).fetchone():
                    raise Problem(409,"Unable to register with those details.")
                db.execute("INSERT INTO users(email,salt,password) VALUES(?,?,?)",(email,salt,password_hash(password,salt)))
            else:
                row=db.execute("SELECT salt,password FROM users WHERE email=?",(email,)).fetchone()
                hashed=password_hash(password,row[0] if row and row[0] else bytes(16))
                if not row or not row[1] or not hmac.compare_digest(hashed,row[1]):
                    raise Problem(401,"Invalid email or password.")
            return self.new_session(db,email,expires,attributes)
        if endpoint == "/api/google":
            if not GOOGLE_CLIENT_ID:
                raise Problem(503,"Google sign-in has not been configured.")
            credential = p.get("credential")
            if not isinstance(credential,str) or len(credential)>16384:
                raise Problem(400,"Invalid Google credential.")
            if not allow_auth("google:"+self.client_address[0]):
                raise Problem(429,"Too many attempts. Try again in a minute.")
            from google.oauth2.id_token import verify_oauth2_token
            from google.auth.transport.requests import Request
            from google.auth.exceptions import GoogleAuthError
            try:
                claims = verify_oauth2_token(credential,Request(),GOOGLE_CLIENT_ID)
            except (ValueError,GoogleAuthError):
                raise Problem(401,"Could not verify Google sign-in. Try again.")
            subject = claims.get("sub")
            email = str(claims.get("email","")).strip().lower()
            if not subject or not email or claims.get("email_verified") is not True:
                raise Problem(401,"Choose a verified Google account.")
            db.execute("BEGIN IMMEDIATE")
            linked = db.execute("SELECT email FROM google_accounts WHERE subject=?",(subject,)).fetchone()
            if linked:
                email = linked[0]
            if p.get("expectedEmail") and p["expectedEmail"] != email:
                raise Problem(409,"This device ledger belongs to another account.")
            if not linked:
                if p.get("mode") != "signup":
                    raise Problem(404,"Create an account with Google first.")
                if db.execute("SELECT 1 FROM users WHERE email=?",(email,)).fetchone():
                    raise Problem(409,"This email already has an account. Use its original sign-in method.")
                if not capacity(db) or db.execute("SELECT count(*) FROM users").fetchone()[0] >= CAP:
                    raise Problem(503,"Hosted signup is paused. You can continue locally.")
                db.execute("INSERT INTO users(email) VALUES(?)",(email,))
                db.execute("INSERT INTO google_accounts(subject,email) VALUES(?,?)",(subject,email))
            return self.new_session(db,email,expires,attributes)
        cookies=SimpleCookie()
        cookies.load(self.headers.get("Cookie",""))
        token=cookies.get("ow_session")
        digest=hashlib.sha256((token.value if token else "").encode()).digest()
        user=db.execute("SELECT email FROM sessions WHERE token=? AND expires>?",(digest,time.time())).fetchone()
        if not user:
            raise Problem(401,"Sign in to sync.")
        email=user[0]
        if endpoint=="/api/logout":
            db.execute("DELETE FROM sessions WHERE token=?",(digest,))
            return {},"ow_session="+attributes+"; Max-Age=0"
        if p.get("email")!=email:
            raise Problem(403,"This device ledger belongs to another account.")
        vault_table = "users"
        if NEON_URL:
            db.execute("SELECT set_config('openwalley.email',?,true)",(email,))
            vault_table = "vaults"
            if endpoint in ("/api/pull","/api/push"):
                db.execute("INSERT INTO vaults(email) VALUES(?) ON CONFLICT DO NOTHING",(email,))
        if endpoint=="/api/delete-account":
            db.execute("DELETE FROM sessions WHERE email=?",(email,))
            db.execute("DELETE FROM google_accounts WHERE email=?",(email,))
            db.execute("DELETE FROM users WHERE email=?",(email,))
            return {},"ow_session="+attributes+"; Max-Age=0"
        if endpoint=="/api/pull":
            rev,blob=db.execute(f"SELECT revision,vault FROM {vault_table} WHERE email=?",(email,)).fetchone()
            entries=json.loads(cipher.decrypt(blob[:12],blob[12:],f"{email}:{rev}".encode())) if blob else []
            return {"revision":rev,"records":entries},None
        if endpoint!="/api/push":
            raise Problem(404,"Unknown API route.")
        rev=p["revision"]
        records=p["records"]
        if type(rev) is not int or rev<0 or not isinstance(records,list):
            raise Problem(400,"Invalid ledger.")
        allowed={"id","title","account","category","label","destination","cents","dateTime","day"}
        ids=set()
        for row in records:
            if not isinstance(row,dict) or row.keys()-allowed or not isinstance(row.get("id"),str) or row["id"] in ids or not isinstance(row.get("title"),str) or row.get("account") not in ("Cash","Bank") or type(row.get("cents")) is not int or not 0<abs(row["cents"])<100000000000:
                raise Problem(400,"Invalid ledger record.")
            ids.add(row["id"])
            kind=row.get("category")
            if kind not in ("Food","Travel","Other","Transfer","Income","Opening") or (kind!="Opening" and (kind=="Income")!=(row["cents"]>0)) or (kind=="Transfer" and (row.get("destination") not in ("Cash","Bank") or row["destination"]==row["account"])):
                raise Problem(400,"Invalid record category or transfer.")
        raw=json.dumps(records,separators=(",",":")).encode()
        if len(raw)>MAX_VAULT or not capacity(db):
            raise Problem(507,"Sync capacity reached. Your local records are kept.")
        changed=db.execute(f"UPDATE {vault_table} SET vault=?,revision=revision+1 WHERE email=? AND revision=?",(seal(email,rev+1,raw),email,rev))
        if not changed.rowcount:
            raise Problem(409,"Another device updated the ledger. Sync again.")
        return {"revision":rev+1},None

if __name__=="__main__":
    ThreadingHTTPServer(("127.0.0.1",PORT),Handler).serve_forever()
