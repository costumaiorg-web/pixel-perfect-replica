import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EmptyState } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { ApiError, createTakedownReport, type CreateTakedownReportInput } from "@/lib/api.gen";
import { keyboardScrollProps } from "@/lib/motion";
import { useCurrentAsset } from "@/lib/store";
import { space } from "@/lib/theme";

type Reason = CreateTakedownReportInput["reason"];

const REASONS: { value: Reason; label: string }[] = [
  { value: "copyright", label: "It's my work (copyright)" },
  { value: "privacy", label: "It shows me or someone I know" },
  { value: "offensive", label: "It's offensive or unsafe" },
  { value: "other", label: "Something else" },
];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ReportSheet() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const asset = useCurrentAsset();
  const [reason, setReason] = useState<Reason>("copyright");
  const [details, setDetails] = useState("");
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState("");

  if (!asset) return <EmptyState title="No picture selected" />;

  const send = async () => {
    const contact = email.trim();
    if (contact && !EMAIL.test(contact)) {
      setProblem("That email address doesn't look complete.");
      return;
    }
    setProblem("");
    setSending(true);
    try {
      await createTakedownReport({
        assetId: asset.id,
        imageUrl: asset.imageUrl,
        sourceName: asset.sourceName,
        sourceUrl: asset.sourceUrl,
        reason,
        ...(details.trim() ? { details: details.trim() } : {}),
        ...(contact ? { contactEmail: contact } : {}),
      });
      toast.show({ message: "Report sent. Thank you." });
      router.back();
    } catch (error) {
      setProblem(
        error instanceof ApiError && error.status === 429
          ? "Too many reports from this phone. Try again in an hour."
          : "The report didn't send. Try again.",
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      {...keyboardScrollProps}
      contentContainerStyle={{ padding: space.margin, paddingBottom: insets.bottom + space.group, gap: space.inset }}
    >
      <Text className="text-[15px] leading-[20px] text-muted-foreground" numberOfLines={2}>
        {asset.title}, from {asset.sourceName}
      </Text>

      <View accessibilityRole="radiogroup" style={{ gap: space.stack }}>
        {REASONS.map((option) => {
          const selected = option.value === reason;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => setReason(option.value)}
              className={
                selected
                  ? "min-h-[48px] justify-center rounded-control bg-primary px-inset active:opacity-80"
                  : "min-h-[48px] justify-center rounded-control bg-secondary px-inset active:opacity-70"
              }
            >
              <Text className={selected ? "text-[17px] font-semibold text-primary-foreground" : "text-[17px] text-secondary-foreground"}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Input
        value={details}
        onChangeText={setDetails}
        placeholder="Anything that helps us check it (optional)"
        multiline
        maxLength={2000}
        accessibilityLabel="Details"
        className="min-h-[96px]"
        style={{ textAlignVertical: "top" }}
      />
      <Input
        value={email}
        onChangeText={setEmail}
        placeholder="Email for a reply (optional)"
        keyboardType="email-address"
        textContentType="emailAddress"
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect={false}
        accessibilityLabel="Email for a reply"
      />
      {problem ? <Text className="text-[15px] text-destructive">{problem}</Text> : null}

      <Button className="min-h-[52px]" disabled={sending} onPress={() => void send()}>
        {sending ? "Sending" : "Send report"}
      </Button>
    </ScrollView>
  );
}
