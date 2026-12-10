import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Briefcase,
  Bus,
  CircleEllipsis,
  Coffee,
  Fuel,
  Gift,
  Receipt,
  Utensils,
  Wallet,
} from "lucide-react-native";
import { Colors, Fonts } from "../theme/tokens";
import { Transaction } from "../types/models";
import { formatRelativeTime, formatRupiah } from "../utils/format";

interface TransactionItemProps {
  transaction: Transaction;
  variant?: "beranda" | "mutasi";
  onPress?: (tx: Transaction) => void;
}

export function parseCategories(category: string): string[] {
  return category
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function getCategoryIcon(category: string, type: string) {
  if (type === "transfer") return ArrowLeftRight;
  const primaryCategory = parseCategories(category)[0] ?? category;
  if (primaryCategory === "Piutang") {
    return type === "income" ? ArrowDownLeft : ArrowUpRight;
  }
  switch (primaryCategory.toLowerCase()) {
    case "makan":
      return Utensils;
    case "jajan":
      return Coffee;
    case "bensin":
      return Fuel;
    case "ongkos":
      return Bus;
    case "tagihan":
      return Receipt;
    case "gaji":
      return Briefcase;
    case "uang saku":
      return Wallet;
    case "bonus":
      return Gift;
    default:
      return type === "income" ? ArrowDownLeft : CircleEllipsis;
  }
}

export function TransactionItem({
  transaction,
  variant = "beranda",
  onPress,
}: TransactionItemProps) {
  const categories = parseCategories(transaction.category);
  const categoryLabel = categories.join(", ") || transaction.category;
  const isReceivable = categories.includes("Piutang");
  const isIncome = transaction.type === "income";
  const isTransfer = transaction.type === "transfer";

  let amountColor: string = Colors.expense;
  let prefix = "- ";
  if (isIncome) {
    amountColor = Colors.income;
    prefix = "+ ";
  } else if (isTransfer) {
    amountColor = Colors.transfer;
    prefix = "";
  } else if (isReceivable) {
    amountColor = Colors.receivable;
    prefix = "- ";
  }

  const pocketLabel = isTransfer
    ? `${transaction.pocket_name ?? "Kantong"} → ${transaction.target_pocket_name ?? "Tujuan"}`
    : transaction.pocket_name ?? "Kantong";
  const title = isTransfer
    ? pocketLabel
    : transaction.note?.trim() || categoryLabel;
  const transferSubtitle = transaction.note?.trim() || "Transfer";
  const IconComp = getCategoryIcon(transaction.category, transaction.type);

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={() => onPress?.(transaction)}
      style={txStyles.row}
    >
      <View style={txStyles.leftWrap}>
        {variant === "beranda" && (
          <View style={txStyles.iconWrap}>
            <IconComp size={16} color={Colors.textSubtle} strokeWidth={2} />
          </View>
        )}

        <View style={txStyles.textCol}>
          <Text
            numberOfLines={1}
            ellipsizeMode="tail"
            style={[txStyles.title, isTransfer && txStyles.transferTitle]}
          >
            {title}
          </Text>

          <View style={txStyles.metaRow}>
            <View style={txStyles.pocketBadge}>
              <Text
                numberOfLines={1}
                ellipsizeMode="tail"
                style={txStyles.pocketBadgeText}
              >
                {isTransfer ? transferSubtitle : pocketLabel}
              </Text>
            </View>
            <Text numberOfLines={1} style={txStyles.metaTime}>
              {formatRelativeTime(transaction.transaction_date)}
            </Text>
          </View>
        </View>
      </View>

      <Text
        numberOfLines={1}
        style={[txStyles.amount, { color: amountColor }]}
      >
        {prefix}
        {formatRupiah(transaction.amount)}
      </Text>
    </TouchableOpacity>
  );
}

const txStyles = StyleSheet.create({
  row: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 5,
  },
  leftWrap: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    marginRight: 12,
    gap: 10,
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: Colors.bgMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  textCol: {
    flex: 1,
    alignItems: "flex-start",
    gap: 4,
  },
  title: {
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    color: Colors.textPrimary,
    maxWidth: "100%",
  },
  transferTitle: {
    fontFamily: Fonts.bold,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginLeft: 0,
    maxWidth: "100%",
  },
  metaTime: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: "#64748B",
    flexShrink: 0,
  },
  pocketBadge: {
    alignSelf: "flex-start",
    marginLeft: 0,
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    flexShrink: 1,
  },
  pocketBadgeText: {
    fontFamily: Fonts.semiBold,
    fontSize: 11,
    color: "#475569",
  },
  amount: {
    fontFamily: Fonts.bold,
    fontSize: 13,
    flexShrink: 0,
  },
});
