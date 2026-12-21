declare module "*.css";
declare module "*.webp";
declare module "*.json" {
  const value: unknown;
  export default value;
}
