import { Parser } from "json2csv";
import * as XLSX from "xlsx";
import { ILead } from "../models/Lead";

const FIELDS = [
  "name",
  "category",
  "rating",
  "reviews",
  "phone",
  "website",
  "address",
  "city",
  "country",
  "niche",
  "leadScore",
  "status",
  "note",
  "followUpDate",
  "contactedAt",
];

export function leadsToCsv(leads: ILead[]): string {
  const plain = leads.map((l) => ({
    name: l.name,
    category: l.category || "",
    rating: l.rating ?? "",
    reviews: l.reviews ?? "",
    phone: l.phone || "",
    website: l.website || "",
    address: l.address || "",
    city: l.city,
    country: l.country,
    niche: l.niche,
    leadScore: l.leadScore,
    status: l.status,
    note: l.note || "",
    followUpDate: l.followUpDate ? new Date(l.followUpDate).toISOString() : "",
    contactedAt: l.contactedAt ? new Date(l.contactedAt).toISOString() : "",
  }));
  const parser = new Parser({ fields: FIELDS });
  return parser.parse(plain);
}

export function leadsToExcel(leads: ILead[]): Buffer {
  const plain = leads.map((l) => ({
    name: l.name,
    category: l.category || "",
    rating: l.rating ?? "",
    reviews: l.reviews ?? "",
    phone: l.phone || "",
    website: l.website || "",
    address: l.address || "",
    city: l.city,
    country: l.country,
    niche: l.niche,
    leadScore: l.leadScore,
    status: l.status,
    note: l.note || "",
    followUpDate: l.followUpDate ? new Date(l.followUpDate).toISOString() : "",
    contactedAt: l.contactedAt ? new Date(l.contactedAt).toISOString() : "",
  }));
  const ws = XLSX.utils.json_to_sheet(plain);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Leads");
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
}
