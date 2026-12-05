# Bayesian Marketing

This template extends Data Science with PyMC, pymc-marketing and ArviZ.
See template-data-science.md for data management. No fitted marketing model
or project-specific priors are generated.

## First sampling check

Create src/bayesian_demo.py:

import arviz as az
import pymc as pm

if __name__ == "__main__":
    with pm.Model():
        mean = pm.Normal("mean", mu=0, sigma=1)
        pm.Normal("observed", mu=mean, sigma=1, observed=[0.1, 0.3, -0.2])
        trace = pm.sample(draws=200, tune=200, chains=2, cores=1, random_seed=42)
    print(az.summary(trace))

Run:

{{run}} python src/bayesian_demo.py

This is a short installation check, not a statistically validated analysis.
For real models, assess convergence, effective sample sizes, divergences and
posterior predictive checks. Marketing models require domain-specific inputs,
priors and validation. Review the installed pymc-marketing documentation before
choosing a model API; no universal marketing model is assumed here.
