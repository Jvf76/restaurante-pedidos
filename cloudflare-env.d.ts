declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    ADMIN_ACCESS_CODE?: string;
    WHATSAPP_ACCESS_TOKEN?: string;
    WHATSAPP_PHONE_NUMBER_ID?: string;
    WHATSAPP_GRAPH_VERSION?: string;
    WHATSAPP_CONFIRMATION_TEMPLATE?: string;
    WHATSAPP_OUT_FOR_DELIVERY_TEMPLATE?: string;
  }
}
