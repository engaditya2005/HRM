export const formatFullName = (firstName?: string | null, lastName?: string | null): string => {
  const f = (firstName || "").trim();
  const l = (lastName || "").trim();
  if (!l || l.toUpperCase() === "NA" || l.toUpperCase() === "N/A") {
    return f;
  }
  return `${f} ${l}`.trim();
};

export const getInitials = (firstName?: string | null, lastName?: string | null): string => {
  const f = (firstName || "").trim();
  const l = (lastName || "").trim();
  const fInit = f.charAt(0).toUpperCase();
  if (!l || l.toUpperCase() === "NA" || l.toUpperCase() === "N/A") {
    return fInit;
  }
  const lInit = l.charAt(0).toUpperCase();
  return `${fInit}${lInit}`;
};
