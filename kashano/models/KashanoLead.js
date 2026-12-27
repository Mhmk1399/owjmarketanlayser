// backend/kashano/models/KashanoLead.js
const mongoose = require('mongoose');

const KashanoLeadSchema = new mongoose.Schema(
  {
    kashanoId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    code: { type: String, index: true }, // Kashano internal filing code (e.g. "1325772")

    // Contact Information
    phone: { type: String, default: null, index: true },
    secondaryPhone: { type: String, default: null },
    ownerName: { type: String, default: null },

    // Deal & Property Types
    eType: { type: String, default: 'APARTMENT', index: true }, // e.g. "APARTMENT", "VILLA", "LAND"
    dealType: { type: String, index: true },                   // e.g. "SALE_OR_EXCHANGE", "RENT", "MORTGAGE"
    fillState: { type: String, default: null },                 // e.g. "RESIDING", "VACANT"
    sanadState: { type: String, default: null },                // e.g. "TAK_BARG"

    // Content
    title: { type: String, trim: true },
    description: { type: String, trim: true },

    // Financials
    totalPrice: { type: Number, default: null, index: true },
    unitPrice: { type: Number, default: null },   // Price per square meter
    depositPrice: { type: Number, default: null }, // Rahn
    monthlyRent: { type: Number, default: null },  // Ejareh
    canExchange: { type: Boolean, default: false },

    // Property Specs
    area: { type: Number, default: null, index: true }, // sizeSubs (sq meters)
    rooms: { type: Number, default: null },
    buildYear: { type: Number, default: null },         // e.g. 1393
    age: { type: Number, default: null },               // Calculated building age in years
    floor: { type: Number, default: null },             // Unit floor
    floors: { type: Number, default: null },            // Total building floors
    floorUnits: { type: Number, default: null },        // Units per floor
    phoneLines: { type: Number, default: null },

    // Architectural Specs & Materials
    viewMaterial: { type: String, default: null }, // Facade, e.g. "SANG", "AJOOR"
    cabinet: { type: String, default: null },      // e.g. "MDF", "HIGH_GLASS"
    toilet: { type: String, default: null },       // e.g. "IRANI_FARANGI"
    flooring: { type: String, default: null },     // e.g. "SERAMIK", "PARQUET"

    // Amenities (Extracted booleans)
    hasElevator: { type: Boolean, default: false },
    hasParking: { type: Boolean, default: false },
    parkingCount: { type: Number, default: 0 },
    hasStorage: { type: Boolean, default: false },
    hasBalcony: { type: Boolean, default: false },
    facilities: [{ type: String }],                // Raw facilities tags array
    tasisat: [{ type: String }],                   // Heating/Cooling tags
    direction: [{ type: String }],                 // e.g. ["EAST", "WEST"]

    // Location & Geo
    city: { type: String, default: 'تهران', index: true },
    state: { type: String, default: 'تهران' },
    district: { type: String, index: true },       // e.g. "کرمان (هدایتی بالای رسالت)"
    areaID: { type: Number, default: null },
    street: { type: String, default: null },       // address.generic (Alley/Street)
    plaq: { type: String, default: null },
    unitNo: { type: String, default: null },
    location: {
      latitude: { type: Number, default: null },
      longitude: { type: Number, default: null },
    },

    // Scraper Status Flags
    isDetailFetched: { type: Boolean, default: false, index: true },
    fetchAttempts: { type: Number, default: 0 },
    lastFetchedAt: { type: Date, default: null },
    sortTime: { type: Date, default: null },

    // Snapshots
    rawDetailPayload: { type: mongoose.Schema.Types.Mixed },
  },
  {
    timestamps: true,
    collection: 'kashano_leads',
  }
);

KashanoLeadSchema.index({ city: 1, district: 1, createdAt: -1 });
KashanoLeadSchema.index({ phone: 1, isDetailFetched: 1 });

module.exports = mongoose.models.KashanoLead || mongoose.model('KashanoLead', KashanoLeadSchema);