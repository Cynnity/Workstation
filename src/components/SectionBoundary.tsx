import { Component, type ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";

/**
 * Keeps a mistake in one section from taking the whole app down. Opening
 * another section starts fresh.
 */
export class SectionBoundary extends Component<{ section: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidUpdate(previous: { section: string }) {
    if (previous.section !== this.props.section && this.state.failed) this.setState({ failed: false });
  }

  componentDidCatch(error: unknown) {
    console.error("[section]", error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="rounded-2xl border border-line/[0.08] bg-card">
        <EmptyState
          icon={TriangleAlert}
          title="This section couldn’t be shown"
          hint="Your data is safe, and the other sections still work. If you’re offline, it may need a connection once."
        >
          <Button variant="outline" onClick={() => this.setState({ failed: false })}>Try again</Button>
          <Button onClick={() => window.location.reload()}>Reload the app</Button>
        </EmptyState>
      </div>
    );
  }
}
