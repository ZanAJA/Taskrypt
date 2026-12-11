export type InjectedConnector = {
  id: "injected";
  name: string;
  type: "injected";
};

export function injected(_options?: { shimDisconnect?: boolean }): InjectedConnector {
  return {
    id: "injected",
    name: "Browser wallet",
    type: "injected"
  };
}
