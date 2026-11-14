package app.linkly.study;

/**
 * The app's pages are a static export of the Linkly site. Every notebook is served from one
 * prebuilt page ("_"), and pages are folders with an index.html. The page reads the real id from
 * the address. Same rules as app/scripts/serve-mobile.mjs (used to test this in a browser).
 */
final class AppPaths {
    private AppPaths() {}

    private static boolean isId(String[] seg, int i) {
        return seg.length > i && !seg[i].isEmpty() && !seg[i].startsWith("__next") && !seg[i].contains(".");
    }

    static String map(String path) {
        if (path == null || path.isEmpty()) return "/index.html";
        String[] seg = path.split("/", -1);
        if (seg.length > 1 && "nb".equals(seg[1]) && isId(seg, 2)) seg[2] = "_";
        if (seg.length > 3 && "nb".equals(seg[1]) && ("learn".equals(seg[3]) || "map".equals(seg[3])) && isId(seg, 4)) seg[4] = "_";
        if (seg.length > 1 && "s".equals(seg[1]) && isId(seg, 2)) seg[2] = "_";
        String out = String.join("/", seg);
        String last = seg[seg.length - 1];
        if (!last.contains(".")) {
            while (out.endsWith("/")) out = out.substring(0, out.length() - 1);
            out = out + "/index.html";
        }
        return out;
    }
}
