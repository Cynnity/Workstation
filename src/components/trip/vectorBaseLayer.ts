import type { Layer } from "leaflet";
import * as maplibre from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import { maplibreGL } from "@maplibre/maplibre-gl-leaflet";
import {
  MAP_PROTOCOL,
  handleMapRequest,
  loadMapStyle,
  rewriteMapUrl,
} from "@/lib/offlineMap";

maplibre.setWorkerUrl(workerUrl);
maplibre.addProtocol(
  MAP_PROTOCOL,
  handleMapRequest as maplibre.AddProtocolAction,
);

/** Rejects when the style can't be loaded or the device has no WebGL 2. */
export async function createVectorBaseLayer(): Promise<Layer> {
  if (!document.createElement("canvas").getContext("webgl2")) {
    throw new Error("WebGL 2 is not available");
  }
  const style = await loadMapStyle();
  return maplibreGL({
    style,
    transformRequest: rewriteMapUrl,
    attributionControl: false,
  });
}
