import api from "../api";

export const MAX_SIGNED_FILE_MB = 10;
export const SIGNED_FILE_TYPES = ["application/pdf", "image/jpeg", "image/png"];

/** Attach the signed copy of a quotation or invoice. */
export async function uploadSignedDocument(
  type: "quotations" | "invoices",
  id: string,
  file: File
): Promise<void> {
  await api.post(`/${type}/${id}/signed-document`, file, {
    headers: { "Content-Type": file.type || "application/octet-stream" },
    // Phone photos can take a while on a slow connection
    timeout: 180000,
  });
}

/** Open a signed copy in a new tab, through a link that expires in minutes. */
export async function openSignedDocument(id: string): Promise<void> {
  // Opened before waiting for the link: browsers block tabs opened later
  const tab = window.open("", "_blank");
  try {
    const { url } = (
      await api.get<{ url: string }>(`/signed-documents/${id}/url`, {
        timeout: 30000,
      })
    ).data;
    if (tab) {
      tab.opener = null;
      tab.location.href = url;
    } else {
      window.location.href = url;
    }
  } catch (err) {
    tab?.close();
    throw err;
  }
}
