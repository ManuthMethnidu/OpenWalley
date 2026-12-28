// Routes use the original capture numbers so a particular state can be opened directly.
const screens = new Map();
const field = (name, value = '', options) => ({name,value,options});
const toggle = (name, value = false) => ({name,value,kind:'toggle'});
const amount = (name = 'Amount', value = '') => ({name,value,kind:'number'});
const date = (name = 'Date') => ({name,kind:'date'});
const choice = (name, options, value = options[0]) => field(name,value,options);
const link = (text,to) => ({text,to});
const section = (title, rows) => ({title,rows});
const action = (text,to) => ({text,to});
const page = (id,title,config={}) => screens.set(id,{id,title,...config});
const formPage = (id,title,fields,saveTo,extra={}) => page(id,title,{fields,saveTo,...extra});
const listPage = (id,title,rows,extra={}) => page(id,title,{sections:[section('',rows)],...extra});
const story = (id,title,headline,copy,next,finish,icon) => page(id,title,{hero:headline,copy,icon,actions:[action('Continue',next),finish]});
const cash = () => choice('Account',ledgerAccounts);
const currency = () => choice('Currency',[...new Set([currencyCode,'LKR','USD','EUR'])]);
const nature = v => choice('Category nature',['Need','Want','Must'],v);
const nameField = value => field('Name',value);
const menuLinks = [link('Home','home.html'),link('Records','home.html#records'),link('Accounts',3),link('Statistics',127),link('Budgets',114),link('Planned payments',118),link('Goals',85),link('Debts',96),link('Investments',30),link('Shopping lists',78),link('Warranties',76),link('Loyalty cards',72),link('Currency rates',70),link('Imports',68),link('Exports',67),link('Settings',1)];
const settingsLinks = [link('User profile',2),link('Accounts',3),link('Categories',5),link('Labels',27),link('Templates',40),link('Filters',45),link('Automatic rules',47),link('Currencies',56),link('Notifications',58),link('Security',59),link('Advanced settings',60),link('Personal data & privacy',61)];
settingsLinks.splice(1,0,link('Backup and recovery',193));
page(193,'Backup and recovery');
page(194,'About OpenWalley');
listPage(1,'Settings',settingsLinks);
formPage(2,'User profile',deviceProfile ? [field('Name',deviceProfile.name),amount('Age',deviceProfile.age||'')] : [field('First name'),field('Last name'),field('Email')],1);
listPage(3,'Accounts',[link('Cash',29)],{collection:'accounts',actions:[action('Add account',4)]});
listPage(4,'Choose an account type',[link('Bank connection',68),link('Investments',30),link('File import',68),link('Manual account',36)]);
const parentIds=[6,11,13,14,15,16,18,19,21,22,24];
const parents=Object.keys(taxonomy);
const categoryLinks=parents.map((n,i)=>link(n,parentIds[i]));
listPage(5,'Categories',categoryLinks);
function category(id,title,parent,items,natureValue,variant='') {
  formPage(id,title,[nameField(title),nature(natureValue),toggle('Show',true)],5,{
    variant, icon:'category', sections:[section('Subcategories',items.map(n=>link(n,({'Bar, cafe':7,'Groceries':8,'Restaurant, fast-food':9,'Miscellaneous':25})[n] || '#subcategory')))],
    actions:[action('Add subcategory',parent==='Others'?26:10)],collectionView:'sub-'+title});
}
for (const [i,title] of parents.entries()) category(parentIds[i],title,title,taxonomy[title].items,taxonomy[title].nature);
for (const [id,base] of [[12,11],[17,16],[20,19],[23,22]]) {
 const original=screens.get(base); page(id,original.title,{...original,id,variant:'More subcategories',anchor:'subcategories'});
}
category(7,'Bar, cafe','Food & Drinks',['K'],'Want');category(8,'Groceries','Food & Drinks',[],'Need');category(9,'Restaurant, fast-food','Food & Drinks',[],'Want');category(25,'Miscellaneous','Others',['Astro gaming cafe','Playdium'],'Want');
for(const [id,back] of [[10,7],[26,25]]) formPage(id,'Create subcategory',[nameField(''),nature('Want'),choice('Icon',['Basket','Receipt','House','Bag'])],back,{collection:'subcategory'});
listPage(27,'Labels',[link('Pizza Hut',28)],{collection:'labels',actions:[action('Add label',39)]});
for(const [id,title,value] of [[28,'Edit label','Pizza Hut'],[39,'Add label','']]) formPage(id,title,[nameField(value),choice('Shade',['Ink','Graphite','Silver']),toggle('Auto assign to new records'),toggle('Archive')],27,{collection:'labels'});
const accountFields=(investment=false)=>[nameField(''),field('Account number'),currency(),choice('Account type',investment?['Stocks & ETF','Crypto']:['Cash','Checking','Savings','Credit card','Loan']),choice('Shade',['Graphite','Ink','Silver']),amount('Initial balance'),toggle('Exclude from statistics'),toggle('Minimum balance'),toggle('Maximum balance')];
formPage(29,'Edit account',[nameField('Cash'),...accountFields().slice(1)],3,{collection:'accounts'});
['Create your investment accounts','Track your portfolio balance','Track dividends and fees','See your investment allocation'].forEach((t,i)=>story(30+i,'Investments',t,['Keep holdings in a dedicated account.','Review the value of your holdings.','Record income and trading costs.','Review the share held in each investment.'][i],i===3?34:31+i,action('Create investment account',34),'chart'));
page(192,'New investment loan');
for(let id=34;id<=38;id++) formPage(id,'New account',accountFields(id<=35),3,{collection:'accounts',variant:['Investment','Investment type','Manual input','Account limits','Exclude from statistics'][id-34],anchor:id>=37?'limit':''});
const templateFields=[nameField('Reload'),amount(),cash(),choice('Category',['Groceries','Restaurants','Train fare','Bus fare','Housing','Shopping','Other'],'Other'),field('Payment type','Cash'),field('Labels'),field('Note'),field('Payee'),choice('Type',['Expense','Income','Transfer']),field('Place')];
listPage(40,'Templates',[link('Reload',41)],{collection:'templates',actions:[action('New template',43)]});
for(let id=41;id<=44;id++) formPage(id,id===43?'New template':'Edit template',id===43?[nameField(''),...templateFields.slice(1)]:templateFields,40,{collection:'templates',variant:['Name','Amount','New','Record type'][id-41]});
for(const id of [45,46]) formPage(id,'Add filter',[nameField(''),choice('Type',['Both','Expense','Income']),field('Record confirmation','All'),field('Categories','All'),cash(),field('Labels'),currency(),field('Payment type','All'),field('Status','All'),toggle('Include transfers',true),toggle('Include debts',true),field('Text search')],1,{variant:id===46?'More filter options':'Criteria',anchor:id===46?'limit':''});
['Assign categories and labels automatically','Recognize transfers automatically','Create a rule from a record'].forEach((t,i)=>story(47+i,'Automatic rules',t,['Match an imported description to a category.','Match records moving between two accounts.','Reuse the details of an existing record.'][i],i===2?50:48+i,action('Add automatic rule',50),'rules'));
listPage(50,'Choose rule type',[link('Income or expense',51),link('Transfer',55)]);
const ruleFields=[nameField(''),field('Keywords'),choice('Type',['None','Income','Expense']),field('Category'),field('Labels')];
formPage(51,'New automatic rule',ruleFields,47,{actions:[action('Keyword help',52),action('Pick category',53),action('Choose type',54)]});
page(52,'How to choose a keyword',{copy:'Choose text that appears in the record description, such as a merchant name.',actions:[action('Got it',51)]});
listPage(53,'Choose category',categoryLinks,{variant:'Rule category',selectTo:51});
formPage(54,'Rule type',[choice('Type',['None','Income','Expense'])],51);
formPage(55,'Transfer rule',[nameField(''),field('Keywords'),choice('From account',ledgerAccounts),choice('To account',[...ledgerAccounts].reverse()),field('Labels')],47);
listPage(56,'Currencies',[link(currencyCode+' · Base currency','#base')],{actions:[action('Add currency',57)],collection:'currencies'});
formPage(57,'New currency',[currency(),amount('Rate'),amount('Inverse rate'),field('Code'),field('Symbol')],56,{collection:'currencies'});
formPage(58,'Notifications',['Balance updates','Reports','Budgets','Planned payments','Goals','Imports','Recurring records'].map(n=>toggle(n,true)),1);
page(59,'Security');
formPage(60,'Advanced settings',[toggle('Number format',true),toggle('Allow rate updates')],1);
formPage(61,'Personal data & privacy',[toggle('Email and messages')],1,{copy:'Receipt photos and local records stay on this device.',actions:[action('Privacy information','#privacy'),action('Delete local ledger','#delete-ledger')]});
for(const id of [62,63,64,126,184]) listPage(id,'Menu',menuLinks,{variant:({62:'Main navigation',63:'Tools',64:'Appearance',126:'Statistics expanded',184:'Light appearance'})[id],sections:[section('',menuLinks),section('More',[link('Tell a friend',65),link('Follow us',181),link('Onboarding',185)])],appearance:true});
page(65,'Tell a friend',{hero:'Share OpenWalley',copy:'Share the project name with a friend.',actions:[action('Copy name','#copy'),action('Done',166)]});
formPage(67,'Export records',[cash(),choice('Type',['All','Expense','Income','Transfer']),field('Payment type','All'),date('From'),date('To'),toggle('Include transfers',true)],62,{actions:[action('CSV','#csv'),action('PDF · print','#print')],saveLabel:'Save preferences'});
page(68,'Imports',{hero:'Import records',copy:'Choose a local file for an import preview.',file:'file',icon:'import'});
listPage(70,'Currency rates',['USD · 333.54','GBP · 437.03','EUR · 365.34'].map(t=>link('LKR / '+t,71)),{copy:'Reference rates'});
formPage(71,'Select pair',[choice('Pair',['LKR / USD','LKR / EUR','LKR / GBP','USD / EUR'])],70);
page(72,'Loyalty cards',{hero:'Keep your cards together',icon:'card',actions:[action('Add card',73)],collectionView:'loyalty'});
page(73,'Scan loyalty card',{visual:'scanner',copy:'Scan with your camera, choose a photo, or enter card details manually.',actions:[action('Enter barcode',74),action('Enter QR code',75)]});
for(const id of [74,75])formPage(id,'New loyalty card',[field('Card name'),field('Card number',id===74?'1234567890':'https://example.com/card'),field('Note')],72,{visual:id===74?'barcode':'qr',collection:'loyalty',variant:id===74?'Barcode':'QR code'});
page(76,'Warranties',{hero:'Keep your warranties together',icon:'warranty',actions:[action('Add warranty',77)],collectionView:'warranties'});
formPage(77,'Add warranty',[nameField(''),choice('Term',['12 months','24 months']),date('Purchase date')],76,{collection:'warranties'});
page(78,'Shopping lists',{hero:'Plan before you shop',actions:[action('Create list',79)],collectionView:'shopping',icon:'basket'});
formPage(79,'New shopping list',[nameField('')],80,{collection:'shopping'});
for(const id of [80,81,83]) page(id,'Shopping list',{variant:id===80?'Empty':id===81?'Items':'Checked items',items:true,actions:[action('List options',82),action('All lists',84)]});
listPage(82,'Shopping list options',[link('Notifications',58),link('Rename list',79),link('Create record','home.html#add-record'),link('Share list','#copy'),link('Delete list','#delete-shopping'),link('All lists',84)]);
listPage(84,'Shopping lists',[link('Weekly shop',81)],{collection:'shopping',actions:[action('New list',79)]});
const goalTabs=[link('Active',85),link('Paused',94),link('Reached',95)];
listPage(85,'Goals',[link('Emergency fund · '+currencyCode+' 10,000',86)],{tabs:goalTabs,collection:'goals',actions:[action('New goal',91)]});
page(86,'Goal detail',{hero:'Emergency fund',visual:'goal',actions:[action('Add saved amount',90),action('Edit goal',87),action('Set goal as reached',89)]});
const goalFields=[nameField('Emergency fund'),amount('Target amount','10000'),amount('Saved already','0'),date('Desired date'),field('Icon','Savings'),field('Note')];
formPage(87,'Edit goal',goalFields,85,{collection:'goals',actions:[action('Pause goal',88)]});
page(88,'Pause goal?',{copy:'Move this goal to Paused.',actions:[action('Pause',94),action('Cancel',87)]});
page(89,'Set goal as reached?',{copy:'This moves the goal to Reached.',actions:[action('Mark reached',95),action('Cancel',86)]});
formPage(90,'Add saved amount',[amount('Saved amount')],86,{keypad:true});
for(const id of [91,92]) page(id,'What are you saving for?',{variant:id===91?'Suggestions':'More suggestions',fields:[nameField('')],saveTo:93,saveLabel:'Continue',sections:[section('Suggestions',(id===91?['New vehicle','New home','Holiday trip','Education','Emergency fund']:['Emergency fund','Health care','Celebration','Children','Charity']).map(n=>link(n,93)))]});
formPage(93,'New goal',[nameField(''),...goalFields.slice(1)],85,{collection:'goals'});
for(const id of [94,95])page(id,'Goals',{tabs:goalTabs,hero:id===94?'Paused goals':'Reached goals',variant:id===94?'Paused':'Reached',actions:[action('New goal',91)]});
const debtTabs=[link('Active',96),link('Closed',97)];
for(const id of [96,97,98]) listPage(id,'Debts',id===97?[link('Repaid loan',113)]:[link('I lent · '+currencyCode+' 2,000',105)],{variant:id===96?'Active':id===97?'Closed':'Add debt',tabs:debtTabs,collection:'debts',actions:id===98?[action('I lent',99),action('I borrowed',102)]:[action('Add debt',98)]});
for(const [id,next] of [[99,101],[103,104]])page(id,'Link a record',{hero:'Already recorded this debt?',copy:'Use an existing transaction or enter the debt details.',actions:[action('Select record',100),action('Skip',next)]});
listPage(100,'Select record',[link('Loan, interests · '+currencyCode+' 2,000',101),link('Bar, cafe · '+currencyCode+' 1,000',104)]);
for(const id of [101,104])formPage(id,id===101?'I lent':'I borrowed',[nameField(''),field('Description'),cash(),amount(),date(),date('Due date')],96,{collection:'debts'});
listPage(102,'Choose debt type',[link('I borrowed from someone',103),link('Bank loan or credit card',36)]);
for(const id of [105,106,113])listPage(id,'Debt records',[link(id===113?'Lending, renting · '+currencyCode+' 1,000':'Loan, interests · '+currencyCode+' 2,000',107)],{variant:id===106?'Options':id===113?'Repaid record':'Active debt',actions:id===106?[action('Edit debt',101),action('Forgive debt',97)]:[action('Add record','home.html#add-record'),action('Options',106)]});
const detailFields=[choice('Type',['Expense','Income','Transfer']),field('Category','Loan, interests'),cash(),amount('Amount','2000'),currency(),date(),field('Time','15:57'),field('Note'),field('Labels'),field('Payee'),field('Payment type','Cash'),field('Warranty','None'),choice('Status',['Cleared','Reconciled','Uncleared']),field('Place')];
for(const id of [107,108,109,110,111]) formPage(id,'Record detail',detailFields,153,{variant:['Amount','More details','Transaction','Actions','Status picker'][id-107],anchor:[108,110,111].includes(id)?'limit':'',actions:[action('Split record',112),action('Create automatic rule',51),action('Open working ledger','home.html#records')]});
formPage(112,'Split record',[amount('Original amount','2000'),field('Category','Loan, interests'),amount('First part'),amount('Second part')],107);
page(114,'Budgets',{hero:'Plan your spending',copy:'Set a category budget and follow it through the month.',icon:'budget',collectionView:'budgets',actions:[action('Create budget',115)]});
const budgetFields=[nameField(''),choice('Period',['Monthly','Weekly','Yearly']),amount(),currency(),field('Categories','All'),choice('Account',['All accounts',...ledgerAccounts]),field('Labels'),toggle('Alert at 80%',true),toggle('Trending over',true),toggle('Over budget',true)];
for(const id of [115,116])formPage(id,'New budget',budgetFields,114,{variant:id===115?'Budget amount':'Alerts',collection:'budgets',anchor:id===116?'limit':'',actions:[action('Choose categories',117)]});
formPage(117,'Select categories',parents.map(n=>toggle(n,true)),115);
page(118,'Planned payments',{hero:'Plan a payment',icon:'clock',collectionView:'payments',actions:[action('Add planned payment',119)]});
const paymentFields=[choice('Type',['Expense','Income']),nameField(''),field('Category'),cash(),amount(),currency(),field('Payment type','Cash'),field('Payee'),choice('Frequency',['One-time','Recurrent']),choice('Repeat',['Daily','Weekly','Monthly'],'Monthly'),amount('Every','1'),date('Start date'),toggle('Notify me',true),field('Note'),field('Labels')];
for(const id of [119,120,121])formPage(id,'Add planned payment',paymentFields,123,{variant:['Amount','Schedule','Frequency'][id-119],collection:'payments',anchor:id===119?'':'limit',actions:[action('Set recurrence',122)]});
formPage(122,'Set recurrence',[choice('Repeat',['Daily','Weekly','Monthly']),amount('Every','1'),toggle('Notify me',true)],120);
listPage(123,'Planned payments',[],{collection:'payments',actions:[action('Filter',124),action('Sort',125),action('Add payment',119)]});
formPage(124,'Filter planned payments',[choice('Type',['All','Expense','Income','Transfer']),field('Period'),field('Category')],123);
formPage(125,'Sort planned payments',[choice('Sort by',['Due date · newest','Due date · oldest','Name · A to Z','Name · Z to A'])],123);
const statsTabs=[link('Balance',127),link('Outlook',133),link('Cash flow',135),link('Spending',140),link('Credit',147),link('Reports',149),link('Assets',152)];
// Historic screenshot URLs resolve to their functional analytics tab.
for (let id=127;id<=152;id++) {
 const tab=statsTabs.filter(tab=>tab.to<=id).at(-1);
 page(id,'Statistics',{variant:tab.text,tabs:statsTabs,charts:tab.text});
}
for(const [id,variant] of [[153,'List'],[154,'Planned records'],[155,'Search'],[156,'Quick actions']]) page(id,'Records',{variant,ledger:'records',fields:id===155?[field('Search records')]:id===154?[toggle('Show planned payments')]:undefined,actions:[action('Open records','home.html#records'),action('New record',157),action('Use template',163)]});
for(const [id,kind,variant] of [[157,'expense','Expense'],[158,'transfer','Transfer'],[159,'income','Income'],[160,'expense','Expense · category selected']])page(id,'New record',{variant,live:'home.html#new-'+kind});
listPage(161,'Account',ledgerAccounts.map(n=>link(n,'home.html#new-expense')),{actions:[action('Account settings',3)]});
listPage(162,'Category',categoryLinks,{variant:'Frequent and all categories',actions:[action('Open category picker','home.html#pick-category')]});
listPage(163,'Template',[link('Reload','home.html#new-expense')],{actions:[action('Manage templates',40)]});
const metadata=[field('Note'),field('Labels'),field('Payee'),date(),field('Time','15:57'),field('Payment type','Cash'),field('Warranty','None'),choice('Status',['Cleared','Reconciled','Uncleared']),field('Place')];
for(const id of [164,165]) formPage(id,'More details',metadata,157,{variant:id===164?'Note and date':'Status and receipt',anchor:id===165?'limit':'',file:'receipt'});
const homeTabs=[link('Accounts',166),link('Budgets & goals',168)];
const homeActions=[action('Add record','home.html#add-record'),action('Edit dashboard',179),action('Go to ledger','home.html')];
for(const [id,variant] of [[166,'Accounts'],[170,'Accounts and categories'],[172,'Spending overview'],[174,'Category breakdown'],[175,'Recent activity'],[176,'Wallet dashboard'],[178,'Dashboard gauges'],[182,'Hidden amounts'],[183,'Light appearance']]){
 page(id,'Home',{variant,tabs:homeTabs,ledger:id===175?'records':'summary',charts:[170,172,174,182,183].includes(id)?'Spending':'Balance',actions:[...homeActions,action('Account detail',171),action('Configure card',173)]});
}
listPage(167,'Notifications',[link('Review your latest spending',140),link('View planned payments',123)]);
listPage(168,'Home',[link('Create a budget',115),link('Emergency fund',86)],{variant:'Budgets & goals',tabs:homeTabs});
listPage(169,'Accounts',[link('Cash',171)],{variant:'Home account settings',actions:[action('Add account',4)]});
page(171,'Account detail',{hero:'Cash',ledger:'cash',charts:'Balance',actions:[action('View records','home.html#records'),action('Edit account',29)]});
formPage(173,'Card configuration',[choice('Period',['This week','This month','This year']),field('Filter','All')],172);
formPage(177,'Card period',[choice('Period',['Today','Yesterday','This week','Previous week','7 days','30 days','This month','6 months','1 year'])],176);
for(const id of [179,180])page(id,'Dashboard card picker',{variant:id===179?'Balance cards':'Cash flow cards',charts:id===179?'Balance':'Cash flow',fields:[choice('Card',id===179?['Actual balance','Balance trend']:['Cash flow','Spending breakdown'])],saveLabel:'Add to dashboard',saveTo:166,collection:'cards'});
listPage(181,'Follow us',['Facebook','Instagram','LinkedIn','X'].map(n=>link(n,'#social')));
const onboarding=[
 ['Your finances in one place','Track accounts and cash in one local ledger.','wallet'],
 ['Connect your bank','Start with a manual account or explore file imports.','bank'],
 ['Track your spending','See your expenses by account and category.','chart'],
 ['Set up your goals','Track what you have saved and what remains.','goal'],
 ['Budget your money','Set a spending limit for a period.','budget'],
 ['Follow your plan','Review upcoming payments and record them as you go.','clock']
];
onboarding.forEach(([hero,copy,icon],i)=>page(185+i,'Welcome',{hero,copy,icon,slide:i+1,actions:[action(i===5?'Continue':'Next',186+i),action('Start now',191)]}));
page(191,'Get started',{hero:'Your ledger, on your device',copy:'Use OpenWalley locally without an account. Hosted sync is available to the first 5,000 accounts.',icon:'wallet',actions:[action('Continue offline','home.html'),action('Hosted signup','#signup')]});

// Variants retain their entry context and the visible controls from the capture.
Object.assign(screens.get(58),{fields:['Daily reminder','Accounts','Unconfirmed records','Budgets','Planned payments','Debts','Imports','New blog posts','Income','Currency rate updates'].map(n=>toggle(n,true))});
Object.assign(screens.get(60),{fields:[toggle('Use decimals',true),toggle('Launch on dashboard',true),amount('Initial day of month','1')]});
screens.get(61).sections=[section('Documents',[link('Privacy policy','#privacy'),link('Terms of service','#terms')]),section('Data portability',[link('Export records',67)])];
screens.get(68).actions=[action('Create an import account',36)];
screens.get(35).fields=accountFields(true).map(f=>f.name==='Account type'?choice('Asset type',['Stocks & ETF','Crypto'],'Crypto'):f);
for(const id of [36,37,38])screens.get(id).fields=accountFields().flatMap(f=>[f,...(f.name==='Minimum balance'?[amount('Minimum amount','0')]:f.name==='Maximum balance'?[amount('Maximum amount','0')]:[])]);
screens.get(38).fields.find(f=>f.name==='Exclude from statistics').value=true;
screens.get(126).sections=[section('Statistics',statsTabs),section('Navigation',menuLinks)];
screens.get(63).sections=[section('Tools',menuLinks.slice(9)),section('Preferences',[link('Settings',1),link('Appearance',1)])];
screens.get(125).saveLabel='Apply sort';screens.get(124).saveLabel='Apply filter';
screens.get(57).actions=[action('Refresh rate','#rates')];
screens.get(68).hero='Import records from a file';
screens.get(70).copy='Sample exchange rates in '+currencyCode;
screens.get(76).actions=[action('Add warranty',77),action('View linked record','home.html#records')];
screens.get(79).saveLabel='Create list';
screens.get(83).variant='Completed items';
screens.get(86).actions.push(action('View goals',85));
screens.get(120).fields=paymentFields.map(f=>f.name==='Frequency'?choice('Frequency',['One-time','Recurrent'],'Recurrent'):f);
screens.get(112).saveLabel='Save split';
screens.get(117).fields=['Food','Travel','Other'].map(n=>toggle(n,true));
screens.get(128).fields=[choice('Period',['Previous week','23 Nov – today','Next week'],'23 Nov – today')];
screens.get(129).saveTo=128;screens.get(130).saveTo=127;
screens.get(173).actions=[action('Select period',177),action('Cancel',172)];
screens.get(179).tabs=screens.get(180).tabs=[link('Balance',179),link('Cash flow',180)];
screens.get(171).sections=[section('Records',[link('View records','home.html#records')])];
screens.get(169).actions.push(action('Account detail',171));
screens.get(154).fields=[toggle('Show planned payments',true),field('Search records')];
screens.get(67).fields[0]=choice('Account',['All',...ledgerAccounts]);
screens.get(67).actions.splice(1,0,action('Excel spreadsheet','#xls'));
screens.get(67).actions.push(action('Encrypted backup',193));
screens.get(35).fields=[choice('Asset type',['Stocks & ETF','Crypto'])];screens.get(35).saveTo=34;
screens.get(111).fields=[choice('Status',['Cleared','Reconciled','Uncleared'])];screens.get(111).saveTo=110;
screens.get(121).collection=undefined;screens.get(121).fields=[choice('Frequency',['One-time','Recurrent'])];screens.get(121).saveTo=120;
screens.get(129).saveLabel='Apply period';
screens.get(52).actions=[action('Got it',51)];
screens.get(3).sections[0].rows=[link('Cash',29)];
screens.get(67).fields[2]=choice('Payment type',['All',...ledgerAccounts]);
screens.get(96).sections=[section('I lent',[link('Loan, interests · '+currencyCode+' 2,000',105)]),section('I borrowed',[link('Bank loan · '+currencyCode+' 1,000',113)])];
screens.get(97).sections=[section('Repaid',[link('Lending, renting · '+currencyCode+' 1,000',113)]),section('Forgiven',[])];
screens.get(106).actions=[action('Forgive debt',97),action('Edit debt',101),action('Cancel',105)];
screens.get(98).sections=screens.get(96).sections;
screens.get(162).sections=[section('Frequently used',[link('Groceries','home.html#pick-category'),link('Restaurants','home.html#pick-category')]),section('All categories',categoryLinks)];
screens.get(181).sections=[section('Social profiles',['Facebook','Instagram','LinkedIn','X'].map(n=>link(n,'#social')))];
screens.get(1).sections=[section('Account',[link('User profile',2)]),section('General',settingsLinks.slice(1,8)),section('Preferences',[link('Home quick links','quick-settings.html'),link('Sound','feedback-settings.html'),...settingsLinks.slice(8),link('About OpenWalley',194)])];

if(window.openWalleyTrial){
 const gate=screens.get(191);
 if(window.openWalleySyncAvailable===false){
  gate.copy='Keep your ledger on this device.';
  gate.actions=[action('Continue locally','home.html')];
 } else {
  gate.copy='Keep records on this device or sync your ledger between devices with a hosted trial account.';
  gate.actions=[action('Continue locally','home.html'),action('Account & sync','sync.html')];
 }
}
