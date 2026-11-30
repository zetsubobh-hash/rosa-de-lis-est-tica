export const WHATSAPP_MASTER_ID = "4649913b-f48b-470e-b407-251803756157";
export const PRIVATE_WHATSAPP_SETTINGS = ["evolution_api_url", "evolution_api_key", "evolution_instance_name"];
export function isPrivateWhatsAppSetting(key: string): boolean {
  return PRIVATE_WHATSAPP_SETTINGS.includes(key);
}
export function canManageWhatsAppApi(userId: string | undefined, admin: boolean): boolean {
  return admin && userId === WHATSAPP_MASTER_ID;
}