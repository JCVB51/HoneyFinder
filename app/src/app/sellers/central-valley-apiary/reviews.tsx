import { StyleSheet, Text, View } from "react-native";
import { Screen } from "../../../components/Screen";
import { averageRating, reviewedSeller, sampleReviews } from "../../../sample-reviews";
import { colors, spacing, typography } from "../../../theme";

export default function SellerReviewsScreen() {
  return (
    <Screen>
      <Text accessibilityRole="header" style={styles.title}>{reviewedSeller.name}</Text>
      <Text style={styles.summary} accessibilityLabel={`${averageRating} out of 5, ${sampleReviews.length} sample reviews`}>
        <Text style={styles.stars}>★</Text> {averageRating} · {sampleReviews.length} sample reviews
      </Text>
      {sampleReviews.map(review => (
        <View key={review.author} style={styles.review}>
          <View style={styles.byline}>
            <Text style={styles.author}>{review.author}</Text>
            <Text style={styles.stars} accessibilityLabel={`${review.rating} out of 5 stars`}>
              {"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}
            </Text>
          </View>
          <Text style={styles.copy}>{review.text}</Text>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...typography.display, color: colors.text, fontSize: 26 },
  summary: { color: colors.secondary, fontSize: 16 },
  review: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border, paddingTop: spacing.lg, gap: spacing.sm },
  byline: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  author: { color: colors.text, fontSize: 16, fontWeight: "600" },
  stars: { color: colors.gold },
  copy: { color: colors.text, fontSize: 15, lineHeight: 22 },
});
