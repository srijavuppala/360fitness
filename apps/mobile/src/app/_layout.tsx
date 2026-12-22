import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { DEMO_MODE } from "../api/client";
import { SessionProvider } from "../features/auth/session";
import { colors } from "../shared/ui/theme";

/** On a wide web screen, show the app at phone width so it looks like the phone app. */
function PhoneFrame({ children }: { children: ReactNode }) {
  if (Platform.OS !== "web") return <>{children}</>;
  return (
    <View style={styles.backdrop}>
      <View style={styles.phone}>
        {DEMO_MODE ? (
          <Text style={styles.demo}>
            Demo: use made-up data only. It stays on this device.
          </Text>
        ) : null}
        <View style={styles.fill}>{children}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "#E7ECEA", alignItems: "center" },
  phone: {
    flex: 1,
    width: "100%",
    maxWidth: 440,
    backgroundColor: colors.background,
    overflow: "hidden",
    boxShadow: "0 0 24px rgba(0,0,0,0.12)",
  },
  fill: { flex: 1 },
  demo: {
    backgroundColor: "#FFF4D6",
    color: "#6B4E00",
    fontSize: 12,
    textAlign: "center",
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
});

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <PhoneFrame>
        <SessionProvider>
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.background },
            }}
          >
            <Stack.Screen name="index" />
            <Stack.Screen name="sign-in" />
            <Stack.Screen
              name="onboarding"
              options={{ gestureEnabled: false }}
            />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="add-food" options={{ presentation: "modal" }} />
            <Stack.Screen name="goals" options={{ presentation: "modal" }} />
            <Stack.Screen name="health" options={{ presentation: "modal" }} />
            <Stack.Screen
              name="log-workout"
              options={{ presentation: "modal" }}
            />
            <Stack.Screen
              name="create-workout"
              options={{ presentation: "modal" }}
            />
            <Stack.Screen name="privacy" options={{ presentation: "modal" }} />
            <Stack.Screen name="account" options={{ presentation: "modal" }} />
            <Stack.Screen name="workout/[id]" />
            <Stack.Screen name="history" />
            <Stack.Screen
              name="session/[id]"
              options={{ gestureEnabled: false }}
            />
          </Stack>
        </SessionProvider>
      </PhoneFrame>
    </SafeAreaProvider>
  );
}
