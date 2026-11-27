# Train a small, explainable Cupertino ADU rent model.
# The 20 example rents are illustrative—not verified rental listings.
import numpy as np 
from sklearn.linear_model import LinearRegression 
# Each row is [ADU square feet, bedrooms, area score, monthly rent dollars].
data = np.array([
    [500,0,3.5,2090], [600,0,3,2540], [600,1,4.5,2700], [650,1,3,2580],
    [700,1,3.5,2700], [700,2,5,3020], [750,1,5,2840], [750,2,3.5,2970],
    [800,2,3,2990], [800,2,4.5,3210], [850,2,3.5,3130], [850,2,4,3180],
    [900,2,3,3260], [900,3,4.5,3320], [950,2,3.5,3320], [950,3,5,3520],
    [1000,2,4.5,3620], [1000,3,5,3650], [1100,3,4,3870], [550,0,4.5,2340],
])
# Scores are demo assumptions: Central=3, West=5, Southwest=4.5, North=4, East=3.5.
# These are not official school ratings or measured neighborhood rent premiums.
# Keep the feature order consistent with the JavaScript prediction equation.
features, rent = data[:, :3], data[:, 3]
# Multiple Linear Regression learns one weight for each feature plus an intercept.
model = LinearRegression().fit(features, rent)
# These rounded weights are copied into index.html for offline, live inference.
print("Weights [SqFt, Beds, AreaScore]:", [f"{w:.9f}" for w in model.coef_])
print(f"Intercept: {model.intercept_:.9f}")
# R² reports fit on these 20 training examples only; it is not a rent guarantee.
print(f"Training R^2: {model.score(features, rent):.9f}")
