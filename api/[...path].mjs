process.env.SELAH_IMPORTABLE = "1";
process.env.SELAH_DB_DIR ||= process.env.VERCEL ? "/tmp" : process.cwd();

const { default: manejar } = await import("../server.mjs");

export default manejar;
