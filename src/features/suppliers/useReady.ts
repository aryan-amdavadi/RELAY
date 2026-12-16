import { useSyncExternalStore } from "react";
const subscribe = () => () => {};
export const useReady = () =>
  useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
