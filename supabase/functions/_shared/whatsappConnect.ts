// Connect the configured instance without logging out, creating or changing it.
export async function requestConnectionQr(baseUrl: string, instance: string, headers: Record<string, string>, request: typeof fetch = fetch) {
  const encoded = encodeURIComponent(instance);
  const stateResponse = await request(`${baseUrl}/instance/connectionState/${encoded}`, { headers });
  if (!stateResponse.ok) return { error: "Não foi possível acessar a instância configurada. Peça ao master para verificar a configuração." };
  const state = await stateResponse.json();
  if ((state?.instance?.state || state?.state) === "open") return { alreadyConnected: true };
  const response = await request(`${baseUrl}/instance/connect/${encoded}`, { headers });
  if (!response.ok) return { error: "Não foi possível gerar o QR Code. Tente novamente." };
  const data = await response.json();
  const qr = data?.qrcode || data?.qrCode || data?.data?.qrcode || data?.data?.qrCode;
  const base64 = data?.base64 || data?.data?.base64 || qr?.base64 || qr?.image;
  const code = data?.code || data?.data?.code || qr?.code;
  return { base64: typeof base64 === "string" ? base64 : undefined, code: typeof code === "string" ? code : undefined };
}