export const WHATSAPP_MASTER_ID = "4649913b-f48b-470e-b407-251803756157";
export const WHATSAPP_JAQUELINE_ID = "bf3d1422-298f-421e-a0e7-55a63e18c6ce";
export const PRIVATE_WHATSAPP_SETTINGS = ["evolution_api_url", "evolution_api_key", "evolution_instance_name"];
export function isPrivateWhatsAppSetting(key: string): boolean {
  return PRIVATE_WHATSAPP_SETTINGS.includes(key);
}
export function canManageWhatsAppApi(userId: string | undefined, admin: boolean): boolean {
  return admin && userId === WHATSAPP_MASTER_ID;
}
export function canConnectWhatsApp(userId: string | undefined, admin: boolean): boolean {
  return admin && (userId === WHATSAPP_MASTER_ID || userId === WHATSAPP_JAQUELINE_ID);
}