import mongoose, { Schema, Document } from 'mongoose';

export interface ISetting extends Document {
  shopName: string;
  shopTagline?: string;
  managerName?: string;
  logoUrl?: string;
  phone: string;
  email: string;
  address: string;
  gstNumber?: string;
  gstPercentage: number;
  currencySymbol: string;
  currencyCode: string;
  invoicePrefix: string;
  termsAndConditions?: string;
  upiId?: string;
  gpayNumber?: string;
  paymentQrUrl?: string;
  defaultDiscountType?: 'percent' | 'fixed';
  defaultDiscountValue?: number;
  createdAt: Date;
  updatedAt: Date;
}

const SettingSchema: Schema = new Schema(
  {
    shopName: { type: String, required: true, default: 'Miracle Laundry' },
    shopTagline: { type: String, default: 'Laundry & Dry Cleaning Live Studio' },
    managerName: { type: String, default: '' },
    logoUrl: { type: String, default: '/logo.jpg' },
    phone: { type: String, required: true, default: '+91 98765 43210' },
    email: { type: String, required: true, default: 'contact@miraclelaundry.com' },
    address: { type: String, required: true, default: '123 Sparkle Avenue, Suite 4B, Commercial Hub' },
    gstNumber: { type: String, default: '22AAAAA0000A1Z5' },
    gstPercentage: { type: Number, default: 0 },
    currencySymbol: { type: String, default: '₹' },
    currencyCode: { type: String, default: 'INR' },
    invoicePrefix: { type: String, default: 'ORD-' },
    termsAndConditions: { type: String, default: 'Items not collected within 30 days are subject to storage charges. Please report any discrepancy within 24 hours of pickup.' },
    upiId: { type: String, default: '9876543210@paytm' },
    gpayNumber: { type: String, default: '9876543210' },
    paymentQrUrl: { type: String, default: '' },
    defaultDiscountType: { type: String, enum: ['percent', 'fixed'], default: 'percent' },
    defaultDiscountValue: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

export default mongoose.model<ISetting>('Setting', SettingSchema);
