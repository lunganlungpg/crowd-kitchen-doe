# Methods

## 1. The plan

$v$ recipes, each person tries $k$ of them. Volunteer number $i$ gets set $i$ of a fixed sequence that depends only on $v$, $k$ and a seed. So every device computes the same plan and no server has to remember who got what.

The sequence is built greedily. Let $r_a$ be how often recipe $a$ was tried so far and $\lambda_{ab}$ how often $a$ and $b$ were in the same set. A new set starts with a recipe that was tried least, and adds the recipe with the smallest $\sum_{b} (2\lambda_{ab} + 1) + 1.5\thinspace (r_a - \min r)$ plus a little noise. Of twelve such attempts the best one is kept. The result is close to a balanced incomplete block design *at every length*. That matters because nobody knows in advance how many people will answer. The order inside a set is random, since the first sample often has an advantage.

**Connected.** If the recipes fall into groups that no person links, no model can compare them. `islands` counts the groups.

## 2. The model

Each recipe has a strength $\theta_a$. A person ranks a set by choosing the best, then the best of the rest, and so on (Plackett–Luce):

$$P(a_1 \succ a_2 \succ \dots \succ a_k) = \prod_{s=1}^{k-1} \frac{e^{\theta_{a_s}}}{\sum_{j \ge s} e^{\theta_{a_j}}} .$$

For $k = 2$ this is the Bradley–Terry model. The chance that $a$ is preferred to $b$ is $1/(1 + e^{\theta_b - \theta_a})$ in every set, whatever else is in it.

The strengths maximise the likelihood times a weak normal prior (standard deviation 3, on the page 1.5), which keeps a recipe finite that won every time. Newton's method, with the negative Hessian $H$ as information. Reported are $\theta - \bar\theta$ and the covariance $(I - J/v)\thinspace  H^{-1} (I - J/v)$.

**Chance to be the best.** 4000 draws from this normal approximation. The page shows this chance beside each recipe, because the top of a list is not the same as the best.

## 3. What a plan can promise

For recipes of about equal strength the information does not depend on the answers. At the stage with $m$ recipes left, a random subset of size $m$ of the $k$, it is $\frac1m (I - \frac1m J)$ on that subset. Averaged over the subsets, every pair in the set gets the weight

$$c_k = \sum_{m=2}^{k} \frac{m-1}{m\thinspace k\thinspace (k-1)}, \qquad c_2 = \tfrac14,\thickspace  c_3 = \tfrac{7}{36} .$$

The information about all strengths is the graph Laplacian with weights $c_k \lambda_{ab}$. Its pseudo-inverse gives the average error of a comparison before anybody has tasted anything. The tests compare it with simulated answers.

A difference is found in 4 of 5 cases if it is about 2.8 standard errors. The page translates this into "x of 100 people prefer one of them".

## 4. Points instead of ranks

Weights, heights or points can be analysed with $y_{ia} = \pi_i + \tau_a + e_{ia}$, with a level $\pi_i$ for each person. `compareNumbers` removes $\pi_i$ and solves for $\tau$ (intra-block analysis). A plain average per recipe does not remove $\pi_i$, so a recipe that went to strict people looks worse.

## 5. Links and codes

The link contains the plan as JSON in base64url after the `#`. This part of an address is not sent to the web server. The answer code contains the person's number in base 32, the ranking as letters, and a check letter $\sum_j c_j 6^{\thinspace \cdot} \bmod 31$. Since 6 and $6 - 1$ are not divisible by 31, every single wrong letter and every swap of two neighbours is noticed, except for letters whose positions in the alphabet of codes differ by 31 (one pair).

## 6. Check against R

`r/leaderboard.R` fits the same model with `optim` in base R. The automatic tests require equal strengths and errors.
