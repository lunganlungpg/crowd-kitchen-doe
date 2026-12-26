# The leaderboard of the browser and the one in R must agree.
here <- if (dir.exists("r")) "r" else "."
source(file.path(here, "leaderboard.R"))
a <- leaderboard(read.csv(file.path(here, "rankings.csv")), items = 0:6)
b <- read.csv(file.path(here, "expected.csv"))
a <- a[order(a$item), ]
stopifnot(max(abs(a$strength - b$strength)) < 1e-4, max(abs(a$se - b$se)) < 1e-3)
cat("7 strengths and errors agree with R\n")
