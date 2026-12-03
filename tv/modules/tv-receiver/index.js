import { requireOptionalNativeModule } from "expo-modules-core";

const TvReceiver = requireOptionalNativeModule("TvReceiver");

export const isAvailable = Boolean(TvReceiver);

export default TvReceiver;
