package app.linkly.study;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

/** Same cases as the browser test of app/scripts/serve-mobile.mjs. */
public class AppPathsTest {
    @Test
    public void pagesAreFoldersWithAnIndex() {
        assertEquals("/index.html", AppPaths.map("/"));
        assertEquals("/home/index.html", AppPaths.map("/home"));
        assertEquals("/home/index.html", AppPaths.map("/home/"));
        assertEquals("/nudge/index.html", AppPaths.map("/nudge/"));
    }

    @Test
    public void everyNotebookUsesTheOnePrebuiltPage() {
        assertEquals("/nb/_/index.html", AppPaths.map("/nb/Ab3xY9/"));
        assertEquals("/nb/_/study/index.html", AppPaths.map("/nb/Ab3xY9/study/"));
        assertEquals("/nb/_/learn/_/index.html", AppPaths.map("/nb/Ab3xY9/learn/m1/"));
        assertEquals("/nb/_/map/_/index.html", AppPaths.map("/nb/Ab3xY9/map/m1"));
        assertEquals("/s/_/index.html", AppPaths.map("/s/share123/"));
    }

    @Test
    public void routerDataFilesFollowTheirPage() {
        assertEquals("/nb/_/index.txt", AppPaths.map("/nb/Ab3xY9/index.txt"));
        assertEquals("/nb/_/study/__next.nb.$d$id.study.__PAGE__.txt", AppPaths.map("/nb/Ab3xY9/study/__next.nb.$d$id.study.__PAGE__.txt"));
    }

    @Test
    public void filesAreLeftAlone() {
        assertEquals("/_next/static/chunks/app.js", AppPaths.map("/_next/static/chunks/app.js"));
        assertEquals("/icon.png", AppPaths.map("/icon.png"));
        assertEquals("/nb/_/index.html", AppPaths.map("/nb/_/index.html"));
    }
}
