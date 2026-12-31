/**
 * The company's details for the legal pages (app#654). Management hasn't
 * confirmed them yet. Leave a value null until it does: a null one isn't shown.
 */
export interface CompanyDetails {
  address: string | null;
  /** The company's registration number, as printed on its certificate. */
  registrationNumber: string | null;
}

export const COMPANY: CompanyDetails = {
  address: null,
  registrationNumber: null,
};
