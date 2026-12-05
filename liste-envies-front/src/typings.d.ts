/* SystemJS module definition */
declare var module: NodeModule;
interface NodeModule {
  id: string;
}

declare module "grid-lanes-polyfill" {
  export function supportsGridLanes(): boolean;
  export function init(options?: { force?: boolean }): unknown;
}
