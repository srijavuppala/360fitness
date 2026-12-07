import { Redirect } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconName } from "../../components/ui";
import { useSession } from "../../lib/session";
import { colors as c } from "../../theme";

const tabs: { name: string; title: string; icon: IconName }[] = [
  { name: "today", title: "Today", icon: "grid-outline" },
  { name: "diary", title: "Diary", icon: "book-outline" },
  { name: "meals", title: "Meals", icon: "calendar-outline" },
  { name: "train", title: "Train", icon: "barbell-outline" },
  { name: "more", title: "More", icon: "ellipsis-horizontal" },
];

export default function TabLayout() {
  const { ready, user } = useSession();
  const insets = useSafeAreaInsets();
  if (!ready) return null;
  if (!user) return <Redirect href="/sign-in" />;
  const bottom = Math.max(insets.bottom, 10);
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: {
          backgroundColor: c.surface,
          borderTopColor: c.border,
          height: 62 + bottom,
          paddingTop: 8,
          paddingBottom: bottom,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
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
                <Icon name={t.icon} color={String(color)} size={20} />
              </View>
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
