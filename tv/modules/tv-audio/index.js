import { requireOptionalNativeModule } from "expo-modules-core";

const TvAudio = requireOptionalNativeModule("TvAudio");

export const isAvailable = Boolean(TvAudio);

export default TvAudio;
