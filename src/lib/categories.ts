export const CATEGORY_GROUPS = [
  { group: "Food", items: ["Groceries", "Bar, cafe", "Restaurant, fast-food"] },
  { group: "Travel", items: ["Train fare", "Public transport", "Fuel", "Taxi", "Parking"] },
  { group: "Other", items: ["Housing", "Utilities", "Shopping", "Health care", "Education", "Subscriptions", "Miscellaneous"] },
] as const;

export const INCOME_CATEGORIES = ["Salary", "Freelance", "Gift", "Refund", "Interest", "Other"] as const;

export const TAXONOMY = {
  "Food & Drinks": { nature: "Need", items: ["Bar, cafe", "Groceries", "Restaurant, fast-food"] },
  Shopping: {
    nature: "Want",
    items: ["Clothes & shoes", "Drug-store, chemist", "Electronics, accessories", "Free time", "Gifts, joy", "Health and beauty", "Home, garden", "Stationery, tools"],
  },
  Housing: { nature: "Must", items: ["Energy, utilities", "Maintenance, repairs", "Mortgage", "Property insurance", "Rent", "Services"] },
  Transportation: { nature: "Need", items: ["Business trips", "Long distance", "Public transport", "Taxi"] },
  Vehicle: { nature: "Need", items: ["Fuel", "Leasing", "Parking", "Rentals", "Vehicle insurance", "Vehicle maintenance"] },
  "Life & Entertainment": { nature: "Want", items: ["Active sport, fitness", "Books, audio, subscriptions", "Education, development", "Health care, doctor", "Hobbies", "Holiday, trips, hotels", "TV, Streaming"] },
  "Communication, PC": { nature: "Need", items: ["Internet", "Phone, cell phone", "Postal services", "Software, apps, games"] },
  "Financial expenses": { nature: "Must", items: ["Advisory", "Charges, Fees", "Fines", "Insurances", "Loan, interests", "Taxes"] },
  Investments: { nature: "Want", items: ["Collections", "Financial investments", "Realty", "Savings"] },
  Income: { nature: "Want", items: ["Checks, coupons", "Dues & grants", "Gifts", "Interests, dividends", "Refunds", "Rental income", "Sale", "Wage, invoices"] },
  Others: { nature: "Want", items: ["Miscellaneous"] },
} as const;
