export interface SupplierWithdrawalLine {
  isOptional?: boolean | null;
  supplierWithdrawnAt?: string | Date | null;
  asset?: { name?: string | null } | null;
  service?: { name?: string | null } | null;
  venue?: { name?: string | null } | null;
}

export interface SupplierWithdrawalTemplate {
  templateAssets?: SupplierWithdrawalLine[] | null;
  templateServices?: SupplierWithdrawalLine[] | null;
  templateVenues?: SupplierWithdrawalLine[] | null;
}

export interface WithdrawnPackageItem {
  name: string;
  required: boolean;
}

/** Lists withdrawn lines and marks the ones that prevent a new booking. */
export function withdrawnPackageItems(
  template?: SupplierWithdrawalTemplate | null,
): WithdrawnPackageItem[] {
  return [
    ...(template?.templateVenues ?? []).flatMap((line) =>
      line.supplierWithdrawnAt
        ? [{ name: line.venue?.name || "Venue", required: true }]
        : [],
    ),
    ...(template?.templateServices ?? []).flatMap((line) =>
      line.supplierWithdrawnAt
        ? [
            {
              name: line.service?.name || "Service",
              required: !line.isOptional,
            },
          ]
        : [],
    ),
    ...(template?.templateAssets ?? []).flatMap((line) =>
      line.supplierWithdrawnAt
        ? [{ name: line.asset?.name || "Gear", required: !line.isOptional }]
        : [],
    ),
  ];
}
