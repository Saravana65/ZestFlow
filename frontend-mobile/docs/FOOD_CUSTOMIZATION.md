# Food Customization (`FoodCustomizationSheet.tsx` & `customizationPricing.ts`)

- **Trigger**: Opens when tapping a customizable dish or its `ADD` / `CUSTOMIZABLE` button across Restaurant Menu, Dish Details, and Cart Recommendations, or `Edit` on a Cart line.
- **Validation**: Enforces required groups, `minSelections`, `maxSelections`, and disables unavailable options (`isAvailable: false`) and the `Add item` CTA until all mandatory groups are valid.
- **Additive Pricing Rule**: All portion/size options apply an additive `+₹` adjustment on top of `foodItem.price` using integer paise (`toPaise` / `fromPaise`).
