import View from "./View";

// One prebuilt page serves every id in the Android app (see lib/route-params.ts); on the web any id works.
export function generateStaticParams() {
  return [{ id: "_", mapId: "_" }];
}

export default function Page() {
  return <View />;
}
