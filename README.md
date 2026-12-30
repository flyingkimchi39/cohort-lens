# Cohort Lens 4.0 | Who does the model miss?

[Guided tour](https://timothykim.network/cohort.html#ai) · [Expert mode](https://timothykim.network/cohort.html#expert) · [Survey audit](https://timothykim.network/cohort.html#audit) · [Experiment log](results.txt)

Open index.html offline or start the guided tour. Each person represents one of 86 older adults who returned to hospital in the simulation. A red cross marks a missed alert. First remove older adults from training. Then lower the threshold and compare false alarms. The final button carries those settings into expert mode.

Expert mode lets you change models, training ages, imputation and thresholds, inspect individual predictions and export results. The survey audit compares retained IDs in synthetic CSV files. The simulation and survey are separate. No patient or original survey records are included.

## A question you can falsify

Does excluding older adults increase missed readmissions simply because fewer rows are available to train the model?

Keep the 600 test IDs fixed. Among 185 simulated adults aged 65+, 86 have events and 99 do not. The forest uses 40 trees, fixed seed 824 and training-only median imputation.

| Training | N | Misses at 20% | False alarms at 20% | Misses at 30% | False alarms at 30% |
|---|---:|---:|---:|---:|---:|
| All ages | 2400 | 5 | 72 | 12 | 55 |
| Under 65 | 1619 | 1 | 94 | 26 | 44 |

At 30%, draw 20 samples without replacement from the all-age pool, each with 1,619 rows. Seeds 1–20 give 9–15 missed events (median 10). The under-65 result lies outside that observed range. Sample size alone looks insufficient to explain the difference in this simulation. At 20%, the direction reverses while the under-65 model flags 94/99 non-events.

The simulator deliberately changes risk and missingness with age. One split, repeated inspection and a fixed forest seed limit generalization. These ranges describe sampled runs, not confidence intervals. No clinical or fairness conclusion follows. For a new evaluation, select thresholds on validation data before opening an untouched test set.

## Reproduce locally

Run from this directory with Node.js 22+ and Python 3.10+. No package installation.

    node compare.cjs
    node test-ui.cjs
    python -B -m unittest
    python cohort.py A.csv B.csv

Compare the first command with results.txt. model.cjs exposes the simulation engine and allows custom training samples. test-ui.cjs exercises the embedded browser code with a simulated DOM. The Python audit runs separately on synthetic survey fixtures.

## Contribution disclosure

The project draws on Timothy Kim's epidemiology background. Codex assisted with implementation, tests and the matched-size experiment. The simulation is separate from the original survey analysis.
