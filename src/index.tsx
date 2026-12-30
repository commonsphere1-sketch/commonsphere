// A tab left open over a new release asks for a part of the site that is no longer there: it takes up the new release, once.
import "@/lib/newRelease";
// Before anything draws a picture: Wikimedia's are loaded without its cookies (see lib/imageCookies.ts).
import "@/lib/imageCookies";
// Every window behaves as a dialog for the keyboard: focus in, kept in, Escape, focus back (see lib/windowKeys.ts).
import "@/lib/windowKeys";
// Every hover description - a `title` - in the site's own glass rather than the browser's grey box (see lib/hoverTips.ts).
import "@/lib/hoverTips";
// First of the data, so the last refresh this browser saw is applied before
// any page reads it (see lib/liveFigures.ts).
import "@/lib/liveFigures";
import ReactDOM from "react-dom/client";
import { IconContext } from "@phosphor-icons/react";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProfilePhotoProvider } from "@/contexts/ProfilePhotoContext";
import { ProfileProvider } from "@/contexts/ProfileContext";
import { LiveDataProvider } from "@/contexts/LiveDataContext";
import { WatchlistProvider } from "@/contexts/WatchlistContext";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import App from "./App";
import "./index.css";

// Order matters: the profile reads the signed-in account from AuthProvider,
// and the avatar and the watch list read the profile. ErrorBoundary wraps everything so a
// render error shows a message instead of a blank white screen.
// Every icon is hidden from screen readers unless it says otherwise: nearly all sit beside the words they stand for, or in a
// button that has its own name, and an unnamed icon is read out as "image" or "graphic". The few that carry a meaning of their
// own are given a name and aria-hidden={false} where they are drawn.
const ICONS = { "aria-hidden": true } as const;

ReactDOM.createRoot(document.getElementById("app")!).render(
  <IconContext.Provider value={ICONS}>
  <ErrorBoundary>
    <AuthProvider>
      <ProfileProvider>
        <ProfilePhotoProvider>
          <WatchlistProvider>
            <LiveDataProvider>
              <ThemeProvider>
                <App />
              </ThemeProvider>
            </LiveDataProvider>
          </WatchlistProvider>
        </ProfilePhotoProvider>
      </ProfileProvider>
    </AuthProvider>
  </ErrorBoundary>
  </IconContext.Provider>,
);
