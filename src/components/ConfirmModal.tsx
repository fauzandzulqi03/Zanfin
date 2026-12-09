import React from "react";
import { Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { AlertTriangle, CheckCircle2, Info } from "lucide-react-native";
import { Colors, Fonts } from "../theme/tokens";

export type ConfirmModalVariant = "danger" | "primary" | "success";

export interface ConfirmModalProps {
  visible: boolean;
  title: string;
  message: string;
  variant?: ConfirmModalVariant;
  confirmText?: string;
  cancelText?: string;
  onConfirm: () => void;
  onCancel?: () => void;
}

const BADGE_STYLE: Record<
  ConfirmModalVariant,
  { bg: string; iconColor: string }
> = {
  danger: {
    bg: "#FEF2F2",
    iconColor: "#EF4444",
  },
  success: {
    bg: "#ECFDF5",
    iconColor: "#10B981",
  },
  primary: {
    bg: "#EFF6FF",
    iconColor: "#2563EB",
  },
};

export function ConfirmModal({
  visible,
  title,
  message,
  variant = "primary",
  confirmText = "Ya, Lanjutkan",
  cancelText,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const badge = BADGE_STYLE[variant] ?? BADGE_STYLE.primary;
  const confirmBg = variant === "danger" ? "#EF4444" : "#0F172A";
  const hasCancel = Boolean(cancelText && cancelText.trim().length > 0);

  function renderIcon() {
    if (variant === "danger") {
      return <AlertTriangle size={20} color={badge.iconColor} strokeWidth={2.1} />;
    }
    if (variant === "success") {
      return <CheckCircle2 size={20} color={badge.iconColor} strokeWidth={2.1} />;
    }
    return <Info size={20} color={badge.iconColor} strokeWidth={2.1} />;
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onCancel ?? onConfirm}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={[styles.iconBadge, { backgroundColor: badge.bg }]}>
            {renderIcon()}
          </View>

          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>

          <View style={styles.buttonRow}>
            {hasCancel ? (
              <>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={onCancel ?? onConfirm}
                  style={styles.cancelButton}
                >
                  <Text
                    style={styles.cancelText}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.85}
                  >
                    {cancelText}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={onConfirm}
                  style={[styles.confirmButtonSplit, { backgroundColor: confirmBg }]}
                >
                  <Text
                    style={styles.confirmText}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.85}
                  >
                    {confirmText}
                  </Text>
                </TouchableOpacity>
              </>
            ) : (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={onConfirm}
                style={[styles.confirmButtonFull, { backgroundColor: confirmBg }]}
              >
                <Text
                  style={styles.confirmText}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                >
                  {confirmText}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  card: {
    width: "82%",
    maxWidth: 300,
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 18,
    alignItems: "center",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 20,
    elevation: 12,
  },
  iconBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  title: {
    fontFamily: Fonts.bold,
    fontSize: 16,
    color: Colors.textPrimary,
    textAlign: "center",
    marginBottom: 6,
  },
  message: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    lineHeight: 18.5,
    color: "#64748B",
    textAlign: "center",
  },
  buttonRow: {
    width: "100%",
    flexDirection: "row",
    gap: 10,
    marginTop: 18,
  },
  cancelButton: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  confirmButtonSplit: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  confirmButtonFull: {
    width: "100%",
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  cancelText: {
    fontFamily: Fonts.semiBold,
    fontSize: 13.5,
    color: "#334155",
  },
  confirmText: {
    fontFamily: Fonts.bold,
    fontSize: 13.5,
    color: "#FFFFFF",
  },
});
