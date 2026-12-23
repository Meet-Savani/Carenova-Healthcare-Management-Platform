import { Component } from "react";
import { Button } from "@/components/ui/button";
import { RefreshCw, Home } from "lucide-react";

const CHUNK_RELOAD_KEY = "carenova_chunk_reload_attempted";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || "An unexpected display error occurred.",
    };
  }

  componentDidCatch(error) {
    const msg = String(error?.message || "");
    const isChunkLoadError =
      /Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk/i.test(msg);

    if (isChunkLoadError) {
      try {
        if (!sessionStorage.getItem(CHUNK_RELOAD_KEY)) {
          sessionStorage.setItem(CHUNK_RELOAD_KEY, "1");
          window.location.reload();
          return;
        }
      } catch {
        // Ignore storage error
      }
    }
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-card border border-border rounded-2xl p-6 text-center shadow-lg space-y-4">
          <h2 className="text-xl font-bold text-foreground">Unable to Load Page</h2>
          <p className="text-sm text-muted-foreground">
            A newer version of Carenova may have been deployed, or this view failed to load cleanly.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <Button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl gap-2"
            >
              <RefreshCw className="w-4 h-4" /> Reload Page
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: "" });
                window.location.assign("/");
              }}
              className="rounded-xl gap-2"
            >
              <Home className="w-4 h-4" /> Home
            </Button>
          </div>
        </div>
      </div>
    );
  }
}
