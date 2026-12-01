# Fit an explainable rent model from 15 published Cupertino rental averages.
# These are neighborhood/city averages, not individual backyard ADU leases.
import numpy as np
from sklearn.linear_model import Ridge
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

# Rows are [square feet, bedrooms, area tier, monthly rent dollars].
# Square-footage pairings and area tiers are benchmark assumptions; the published
# sources report average rents but do not provide all of these row-level pairings.
data = np.array([
    [416, 0, 2, 2644],   # Apartments.com North Cupertino studio average, Nov 2026.
    [416, 0, 3, 2585],   # Apartments.com Downtown Cupertino studio average, Nov 2026.
    [416, 0, 4, 2793],   # Apartments.com Cupertino citywide studio average, Nov 2026.
    [680, 1, 1, 2865],   # Rent.com Garden Gate one-bedroom average, Nov 2026.
    [700, 1, 1, 3095],   # Rent.com Rancho Rinconada one-bedroom average, Nov 2026.
    [720, 1, 3, 3202],   # Rent.com Homestead Road one-bedroom average, Nov 2026.
    [740, 1, 3, 3459],   # Rent.com Cupertino City Center one-bedroom average, Nov 2026.
    [758, 1, 4, 3636],   # Apartments.com Cupertino citywide one-bedroom average, Nov 2026.
    [760, 1, 5, 3624],   # Rent.com Vallco Park North one-bedroom average, Nov 2026.
    [920, 2, 1, 3518],   # Rent.com Garden Gate two-bedroom average, Nov 2026.
    [950, 2, 3, 3895],   # Rent.com Homestead Road two-bedroom average, Nov 2026.
    [980, 2, 1, 4106],   # Rent.com Rancho Rinconada two-bedroom average, Nov 2026.
    [1000, 2, 3, 4130],  # Rent.com Cupertino City Center two-bedroom average, Nov 2026.
    [1035, 2, 4, 4489],  # Apartments.com Cupertino citywide two-bedroom average, Nov 2026.
    [1050, 2, 5, 4560],  # Rent.com Vallco Park North two-bedroom average, Nov 2026.
], dtype=float)

# The first three columns are the model inputs; rent is the prediction target.
features, rent = data[:, :3], data[:, 3]
assert data.shape == (15, 4), f"Expected exactly 15 rows; got {data.shape}"

# Standardize inputs before L2 regularization so feature scales are comparable.
model = make_pipeline(StandardScaler(), Ridge(alpha=1.0)).fit(features, rent)
scaler, ridge = model.named_steps["standardscaler"], model.named_steps["ridge"]

# Convert standardized coefficients back to the raw SqFt/Beds/AreaScore equation.
raw_weights = ridge.coef_ / scaler.scale_
raw_intercept = ridge.intercept_ - sum(raw_weights * scaler.mean_)

# Copy these raw-feature values into the browser's rentModel constants.
print(f"Training rows: {len(data)} published market averages")
print("Raw weights [SqFt, Beds, AreaScore]:", [f"{weight:.9f}" for weight in raw_weights])
print(f"Raw intercept: {raw_intercept:.9f}")
print(f"Training R^2: {model.score(features, rent):.9f}")
