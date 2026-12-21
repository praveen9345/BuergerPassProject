// Error boundary (v1.0.1): a JS error must never look like a native crash.
// If anything in the trainer throws, show a plain-language screen with a
// "Try again" button instead of a blank screen or a killed app.
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

interface Props {
  children: React.ReactNode;
  accent?: string;
  onRetry?: () => void;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    // Deliberately not re-throwing: the boundary IS the recovery path.
    // eslint-disable-next-line no-console
    console.error("App error caught by boundary:", error);
  }

  render() {
    if (this.state.error) {
      const accent = this.props.accent ?? "#0284c7";
      return (
        <View style={styles.root}>
          <Text style={styles.title}>Something went wrong</Text>
          <Text style={styles.body}>
            The app hit a problem and stopped that screen. Your progress is
            saved on this phone — nothing is lost.
          </Text>
          <Pressable
            style={[styles.button, { backgroundColor: accent }]}
            onPress={() => {
              this.setState({ error: null });
              this.props.onRetry?.();
            }}
          >
            <Text style={styles.buttonText}>Try again</Text>
          </Pressable>
          <Text style={styles.hint}>If it keeps happening, close the app fully and open it again.</Text>
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", padding: 24 },
  title: { fontSize: 24, fontWeight: "800", color: "#0a2540", marginBottom: 12, textAlign: "center" },
  body: { fontSize: 16, lineHeight: 24, color: "#475569", textAlign: "center", marginBottom: 20 },
  button: { minHeight: 52, minWidth: 200, borderRadius: 26, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 },
  buttonText: { color: "#fff", fontSize: 17, fontWeight: "800" },
  hint: { fontSize: 14, color: "#64748b", textAlign: "center", marginTop: 16, lineHeight: 20 },
});
