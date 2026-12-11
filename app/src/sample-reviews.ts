export const reviewedSeller = { name: "Central Valley Apiary", zip: "93301" };

export const sampleReviews = [
  {
    author: "Maya R.",
    rating: 5,
    text: "I tried the orange blossom and the wildflower side by side. The orange blossom was lighter and just right for my tea.",
  },
  {
    author: "Alex T.",
    rating: 4,
    text: "My jars were ready when I arrived. I drove past the pickup entrance the first time, so I’d ask for directions before heading over.",
  },
];

export const averageRating = (
  sampleReviews.reduce((sum, review) => sum + review.rating, 0) / sampleReviews.length
).toFixed(1);
