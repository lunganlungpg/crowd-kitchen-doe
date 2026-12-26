# Plackett-Luce leaderboard in base R, from a table with one row per person, best recipe first.
# source("leaderboard.R"); leaderboard(read.csv("rankings.csv"), items = 0:6)

leaderboard <- function(rankings, items = sort(unique(unlist(rankings))), prior = 3) {
  R <- matrix(match(as.matrix(rankings), items), nrow(rankings))
  v <- length(items)
  loss <- function(x) {
    e <- matrix(exp(x)[R], nrow(R)); s <- 0
    for (j in seq_len(ncol(R) - 1)) s <- s + sum(log(e[, j]) - log(rowSums(e[, j:ncol(R), drop = FALSE])))
    -s + sum(x^2) / (2 * prior^2)
  }
  fit <- optim(numeric(v), loss, method = "BFGS", hessian = TRUE, control = list(reltol = 1e-15, maxit = 500))
  P <- diag(v) - 1 / v
  V <- P %*% solve(fit$hessian) %*% P
  out <- data.frame(item = items, strength = fit$par - mean(fit$par), se = sqrt(diag(V)))
  out[order(-out$strength), ]
}
