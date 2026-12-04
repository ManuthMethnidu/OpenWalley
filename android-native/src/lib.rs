mod ledger;

use eframe::egui::{self, Color32, FontData, FontDefinitions, FontFamily, FontId, RichText, Ui};
use ledger::{cents, money, Kind, Ledger};
use winit::platform::android::activity::AndroidApp;

#[no_mangle]
fn android_main(app: AndroidApp) {
    let database = app
        .internal_data_path()
        .ok_or_else(|| "Android storage is unavailable.".to_owned())
        .and_then(|dir| {
            std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
            Ledger::open(&dir).map_err(|e| e.to_string())
        });
    let options = eframe::NativeOptions {
        android_app: Some(app),
        ..Default::default()
    };
    let _ = eframe::run_native(
        "OpenWalley Preview",
        options,
        Box::new(move |cc| {
            configure(&cc.egui_ctx);
            Ok(Box::new(Wallet::new(database)))
        }),
    );
}

fn configure(ctx: &egui::Context) {
    let mut fonts = FontDefinitions::default();
    fonts.font_data.insert(
        "dm".into(),
        FontData::from_static(include_bytes!("../../design/fonts/dm-sans.ttf")).into(),
    );
    fonts.font_data.insert(
        "bricolage".into(),
        FontData::from_static(include_bytes!("../../design/fonts/bricolage.ttf")).into(),
    );
    fonts
        .families
        .entry(FontFamily::Proportional)
        .or_default()
        .insert(0, "dm".into());
    fonts.families.insert(
        FontFamily::Name("brand".into()),
        vec!["bricolage".into(), "dm".into()],
    );
    ctx.set_fonts(fonts);
    ctx.set_visuals(egui::Visuals::dark());
    ctx.style_mut(|style| {
        style.spacing.item_spacing = egui::vec2(8., 8.);
        style.spacing.interact_size.y = 44.;
        style.visuals.panel_fill = Color32::from_gray(21);
        style.visuals.selection.bg_fill = Color32::from_gray(75);
    });
}

struct Draft {
    kind: Kind,
    amount: String,
    category: &'static str,
}

impl Draft {
    fn new(kind: Kind) -> Self {
        Self {
            kind,
            amount: String::new(),
            category: kind.title(),
        }
    }

    fn key(&mut self, key: &str) {
        match key {
            "⌫" => {
                self.amount.pop();
            }
            "." if !self.amount.contains('.') => {
                if self.amount.is_empty() {
                    self.amount.push('0');
                }
                self.amount.push('.');
            }
            _ if key.len() == 1 && key.as_bytes()[0].is_ascii_digit() => {
                let mut candidate = self.amount.clone();
                if candidate == "0" {
                    candidate.clear();
                }
                candidate.push_str(key);
                if cents(&candidate).is_some() {
                    self.amount = candidate;
                }
            }
            _ => {}
        }
    }
}

struct Wallet {
    ledger: Result<Ledger, String>,
    draft: Option<Draft>,
    message: String,
}

impl Wallet {
    fn new(ledger: Result<Ledger, String>) -> Self {
        let draft = ledger
            .as_ref()
            .ok()
            .filter(|l| !l.summary.started)
            .map(|_| Draft::new(Kind::Opening));
        Self {
            ledger,
            draft,
            message: String::new(),
        }
    }

    fn editor(&mut self, ui: &mut Ui) {
        let draft = self.draft.as_mut().unwrap();
        let opening = draft.kind == Kind::Opening;
        ui.label(heading(draft.kind.title(), 27.));
        if opening {
            ui.label("How much cash do you have? You can start at zero.");
        }
        ui.label(heading(
            if draft.amount.is_empty() {
                "0"
            } else {
                &draft.amount
            },
            39.,
        ));
        ui.label("LKR   ·   Cash");
        if !opening {
            let categories: &[&'static str] = if draft.kind == Kind::Income {
                &["Income", "Salary", "Other"]
            } else {
                &["Expense", "Food", "Travel", "Other"]
            };
            ui.horizontal_wrapped(|ui| {
                for &category in categories {
                    if ui
                        .selectable_label(draft.category == category, category)
                        .clicked()
                    {
                        draft.category = category;
                    }
                }
            });
        }
        ui.add_space(4.);
        let width = ((ui.available_width() - 2. * ui.spacing().item_spacing.x) / 3.).floor();
        for row in [
            ["7", "8", "9"],
            ["4", "5", "6"],
            ["1", "2", "3"],
            [".", "0", "⌫"],
        ] {
            ui.horizontal(|ui| {
                for key in row {
                    if ui
                        .add_sized(
                            [width, 44.],
                            egui::Button::new(RichText::new(key).size(20.)),
                        )
                        .clicked()
                    {
                        draft.key(key);
                    }
                }
            });
        }
        let value = cents(&draft.amount).unwrap_or(0);
        let label = if opening {
            "Start ledger"
        } else {
            "Save record"
        };
        let save = ui
            .add_enabled_ui(opening || value > 0, |ui| primary(ui, label))
            .inner;
        if save {
            let result = self
                .ledger
                .as_mut()
                .unwrap()
                .save(draft.kind, draft.category, value);
            match result {
                Ok(()) => {
                    self.draft = None;
                    self.message = if opening {
                        "Ledger ready."
                    } else {
                        "Record saved."
                    }
                    .into();
                }
                Err(_) => {
                    self.message =
                        "Could not save on this device. Your entry is still here.".into();
                }
            }
        } else if !opening && ui.button("Cancel").clicked() {
            self.draft = None;
            self.message.clear();
        }
    }

    fn home(&mut self, ui: &mut Ui) {
        let summary = &self.ledger.as_ref().unwrap().summary;
        ui.label("Cash balance");
        ui.label(heading(&money(summary.balance), 40.));
        ui.label("LKR");
        ui.add_space(8.);
        if primary(ui, "Add expense") {
            self.draft = Some(Draft::new(Kind::Expense));
            self.message.clear();
        }
        if ui
            .add_sized([ui.available_width(), 44.], egui::Button::new("Add income"))
            .clicked()
        {
            self.draft = Some(Draft::new(Kind::Income));
            self.message.clear();
        }
        ui.add_space(12.);
        ui.label(heading("Recent records", 23.));
        for item in &summary.recent {
            ui.separator();
            ui.horizontal_wrapped(|ui| {
                ui.strong(&item.title);
                let sign = if item.cents > 0 { "+" } else { "" };
                ui.label(format!("{sign}{} LKR", money(item.cents)));
            });
            ui.small(&item.date);
        }
    }
}

fn heading(text: &str, size: f32) -> RichText {
    RichText::new(text).font(FontId::new(size, FontFamily::Name("brand".into())))
}

fn primary(ui: &mut Ui, label: &str) -> bool {
    let text = RichText::new(label).size(16.).color(Color32::from_gray(22));
    ui.add_sized(
        [ui.available_width(), 46.],
        egui::Button::new(text).fill(Color32::from_gray(237)),
    )
    .clicked()
}

impl eframe::App for Wallet {
    fn update(&mut self, ctx: &egui::Context, _: &mut eframe::Frame) {
        egui::CentralPanel::default()
            .frame(egui::Frame::central_panel(&ctx.style()).inner_margin(16))
            .show(ctx, |ui| {
                egui::ScrollArea::vertical()
                    .auto_shrink([false, false])
                    .show(ui, |ui| {
                        ui.add_space(20.);
                        ui.label(heading("OpenWalley", 30.));
                        ui.separator();
                        ui.add_space(8.);
                        if let Err(error) = &self.ledger {
                            ui.label("Your cash ledger could not be opened.");
                            ui.small(error);
                        } else if self.draft.is_some() {
                            self.editor(ui);
                        } else {
                            self.home(ui);
                        }
                        if !self.message.is_empty() {
                            ui.label(&self.message);
                        }
                        ui.add_space(32.);
                    });
            });
    }
}
