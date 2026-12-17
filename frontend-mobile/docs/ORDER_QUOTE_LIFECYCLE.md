# Quote lifecycle

Quotes belong to the issuing session for 300 seconds. Cart mutations clear the mobile quote and payment. Submission validates the cart again and compares all priced lines, locations, constraints and totals with the stored snapshot. Only one submission may consume a quote. A valid replay is looked up before expiry checks. After expiry review a new quote. Previously issued quotes cannot authorize different contents.
