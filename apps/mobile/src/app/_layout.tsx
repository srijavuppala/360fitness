import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SessionProvider } from "../lib/session";
import { colors } from "../theme";

export default function RootLayout() {
  return (
    <SafeAreaProvider>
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
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="add-food" options={{ presentation: "modal" }} />
          <Stack.Screen name="goals" options={{ presentation: "modal" }} />
          <Stack.Screen
            name="log-workout"
            options={{ presentation: "modal" }}
          />
          <Stack.Screen
            name="create-workout"
            options={{ presentation: "modal" }}
          />
          <Stack.Screen name="account" options={{ presentation: "modal" }} />
          <Stack.Screen name="workout/[id]" />
        </Stack>
      </SessionProvider>
    </SafeAreaProvider>
  );
}
