import { Redirect } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconName } from "../../shared/ui/components";
import { useSession } from "../../features/auth/session";
import { useOnboardingGate } from "../../features/onboarding/useOnboardingGate";
import { colors as c, shadow } from "../../shared/ui/theme";

const tabs: { name: string; title: string; icon: IconName; on: IconName }[] = [
  { name: "today", title: "Today", icon: "home-outline", on: "home" },
  { name: "diary", title: "Diary", icon: "book-outline", on: "book" },
  {
    name: "meals",
    title: "Meals",
    icon: "restaurant-outline",
    on: "restaurant",
  },
  { name: "train", title: "Train", icon: "barbell-outline", on: "barbell" },
  {
    name: "more",
    title: "More",
    icon: "person-circle-outline",
    on: "person-circle",
  },
];

export default function TabLayout() {
  const { ready, user } = useSession();
  const insets = useSafeAreaInsets();
  const gate = useOnboardingGate(user?.id);
  if (!ready) return null;
  if (!user) return <Redirect href="/sign-in" />;
  // A new account answers the onboarding questions before seeing Today.
  if (gate.checking) return null;
  if (gate.needs) return <Redirect href="/onboarding" />;
  const bottom = Math.max(insets.bottom, 10);
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: {
          backgroundColor: c.surface,
          borderTopWidth: 0,
          height: 64 + bottom,
          paddingTop: 8,
          paddingBottom: bottom,
          boxShadow: shadow.raised,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: "700" },
      }}
    >
      {tabs.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            tabBarIcon: ({ color, focused }) => (
              <View
                style={{
                  width: 52,
                  height: 30,
                  borderRadius: 15,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: focused ? c.sage : "transparent",
                }}
              >
                <Icon
                  name={focused ? t.on : t.icon}
                  color={String(color)}
                  size={21}
                />
              </View>
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
