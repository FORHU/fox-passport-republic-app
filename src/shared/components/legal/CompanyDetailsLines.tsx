import { COMPANY, type CompanyDetails } from "@/shared/constants/company";

/** The confirmed business address and registration number, or nothing. */
export function CompanyDetailsLines({
  company = COMPANY,
}: {
  company?: CompanyDetails;
}) {
  const { address, registrationNumber } = company;
  return (
    <>
      {address && (
        <p className="mt-1 text-sm text-gray-300">Address: {address}</p>
      )}
      {registrationNumber && (
        <p className="mt-1 text-sm text-gray-300">
          Registration number: {registrationNumber}
        </p>
      )}
    </>
  );
}
