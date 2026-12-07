import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Icon } from "../components/ui";
import { colors as c } from "../theme";

export const PRIVACY_UPDATED = "December 7, 2026";
export const PRIVACY_CONTACT = "srijavuppala11@gmail.com";

/** Plain-language privacy policy for the public demo. Open to everyone. */
export const privacySections: { title: string; body: string[] }[] = [
  {
    title: "What you enter",
    body: [
      "Your name and email address when you create an account.",
      "A password, if you sign up with email. It is stored only as a scrambled (hashed) value, never as the password itself.",
      "The meals, workouts and goals you log.",
    ],
  },
  {
    title: "Signing in with Google",
    body: [
      "If you choose Google, Google tells the app your name, your email address and an ID for your Google account. The app uses them only to create and open your account. It doesn’t ask Google for anything else, such as your contacts, files or calendar.",
    ],
  },
  {
    title: "Where it’s kept",
    body: [
      "In this demo, everything stays in your browser’s storage on the device you use. It isn’t sent to a 360 Fitness server, so another phone or browser won’t see it.",
    ],
  },
  {
    title: "Who else is involved",
    body: [
      "We don’t sell or share your information.",
      "The site is hosted by Vercel, which may keep standard web request logs, such as IP addresses.",
      "Google’s sign-in button loads from Google and follows Google’s own privacy policy.",
    ],
  },
  {
    title: "Deleting your data",
    body: [
      "Go to More, then Delete account, to remove your account and everything you logged from this device. Clearing this site’s data in your browser removes it too.",
    ],
  },
  {
    title: "Health information",
    body: [
      "360 Fitness doesn’t give medical advice. This demo isn’t built to hold protected health information and isn’t HIPAA compliant, so please don’t enter real health records.",
    ],
  },
  {
    title: "Changes and questions",
    body: [
      "If this policy changes, the date at the top changes too.",
      `Questions: ${PRIVACY_CONTACT}`,
    ],
  },
];

export default function Privacy() {
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: c.background }}
      edges={["top", "bottom"]}
    >
      <ScrollView contentContainerStyle={s.page}>
        <Pressable
          accessibilityRole="link"
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/")
          }
          style={s.back}
          hitSlop={8}
        >
          <Icon name="arrow-back" size={18} color={c.primary} />
          <Text style={s.backText}>360 Fitness</Text>
        </Pressable>
        <Text style={s.eyebrow}>360 FITNESS DEMO</Text>
        <Text style={s.title} accessibilityRole="header">
          Privacy policy
        </Text>
        <Text style={s.muted}>Last updated {PRIVACY_UPDATED}</Text>
        <Text style={s.body}>
          This page explains what the 360 Fitness demo collects and where it
          goes. The demo is for trying the app, so please use made-up
          information only.
        </Text>
        {privacySections.map((section) => (
          <View key={section.title} style={s.section}>
            <Text style={s.h2} accessibilityRole="header">
              {section.title}
            </Text>
            {section.body.map((p) => (
              <Text key={p} style={s.body}>
                {p}
              </Text>
            ))}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  page: {
    padding: 24,
    gap: 12,
    paddingBottom: 48,
    maxWidth: 640,
    width: "100%",
    alignSelf: "center",
  },
  back: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    marginBottom: 8,
  },
  backText: { color: c.primary, fontWeight: "700", fontSize: 15 },
  eyebrow: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.2,
    color: c.primary,
  },
  title: {
    fontSize: 30,
    fontWeight: "800",
    color: c.text,
    letterSpacing: -0.6,
  },
  muted: { fontSize: 14, color: c.muted },
  section: {
    gap: 8,
    backgroundColor: c.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: c.border,
    padding: 16,
  },
  h2: { fontSize: 17, fontWeight: "700", color: c.text },
  body: { fontSize: 15, lineHeight: 22, color: c.text },
});
