export type PagedResult<T> = {
  results: T[];
  pageCount: number;
  totalCount: number;
};

export type InspectionCheck = {
  Category: string;
  Status: string;
  Score: number;
  Notes: string;
};

export type Auction = {
  id: string;
  reservePrice: number;
  minBidIncrement: number;
  seller: string;
  winner?: string;
  soldAmount?: number;
  currentHighBid?: number;
  createdAt: string;
  updatedAt: string;
  startsAt?: string;
  auctionEnd: string;
  extensionCount: number;
  status: string;
  approvalStatus: string;
  moderationNotes?: string;
  isFeatured: boolean;
  isDemoListing: boolean;
  viewCount: number;

  make: string;
  model: string;
  variant: string;
  color: string;
  description: string;
  year: number;
  mileage: number;
  imageUrl: string;
  imageUrlsJson: string;
  has360View: boolean;
  panoramaImagesJson: string;
  documentsJson: string;

  engineCapacity: string;
  horsepower: number;
  torque: string;
  topSpeedKmh: number;
  accelerationZeroToHundred: string;
  fuelType: string;
  transmission: string;
  drivetrain: string;
  bodyType: string;

  city: string;
  state: string;
  registrationNumber: string;
  registrationYear: number;
  ownershipCount: string;
  conditionGrade: string;
  inspectionScore: number;
  inspectionSummary: string;
  inspectionReportJson: string;
};

export type Bid = {
  id: string;
  auctionId: string;
  bidder: string;
  bidTime: string;
  amount: number;
  bidStatus: string;
  isProxyBid?: boolean;
  suspiciousReason?: string;
};

export type PaymentRecord = {
  id: string;
  auctionId: string;
  username: string;
  paymentType: string;
  amountInr: number;
  platformFeeInr: number;
  gstInr: number;
  currency: string;
  status: string;
  provider: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  invoiceNumber?: string;
  createdAt: string;
  paidAt?: string;
};

export type NotificationItem = {
  id: string;
  recipient: string;
  title: string;
  message: string;
  type: string;
  auctionId?: string;
  isRead: boolean;
  createdAt: string;
};

export type EmailLogItem = {
  id: string;
  recipientUsername: string;
  subject: string;
  body: string;
  status: string;
  sentAt: string;
};

export type PriceEstimateFactor = {
  factor: string;
  impact: string;
  explanation: string;
};

export type PriceEstimateResponse = {
  estimatedMinInr: number;
  estimatedFairValueInr: number;
  estimatedMaxInr: number;
  methodology: string;
  disclaimer: string;
  supportingFactors: PriceEstimateFactor[];
  comparableVehicles: {
    id: string;
    title: string;
    mileage: number;
    city: string;
    status: string;
    referencePriceInr: number;
  }[];
};

export type AssistantVehicleRef = {
  id: string;
  title: string;
  city: string;
  horsepower: number;
  mileage: number;
  imageUrl: string;
  status: string;
  priceInr: number;
};

export type AssistantQueryResponse = {
  answer: string;
  providerMode: string;
  referencedVehicles: AssistantVehicleRef[];
  suggestedPrompts: string[];
};

export type BidInsightsResponse = {
  auctionId: string;
  positioning: string;
  estimatedMinInr: number;
  estimatedFairValueInr: number;
  estimatedMaxInr: number;
  methodology: string;
  supportingFactors: PriceEstimateFactor[];
  comparableAuctions: {
    id: string;
    vehicle: string;
    mileage: number;
    city: string;
    status: string;
    priceInr: number;
  }[];
};

export type BrandStat = {
  make: string;
  count: number;
  liveCount: number;
};
