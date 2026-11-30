import View from "../View";

// The notes are the notebook's first page now; this address is kept for old links.
export function generateStaticParams() {
  return [{ id: "_" }];
}

export default function Page() {
  return <View />;
}
