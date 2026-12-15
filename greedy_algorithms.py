"""
DSA Research Project - Topic 1: Greedy Algorithms
Student: Zerentac Memmedova
Language: Python 3.10+

AI note: AI was used only to explain the ideas and to write the comments.
The code was written by the student.
"""


def greedy_coin_change(coins, amount):
    # Takes the biggest coin first. Returns the chosen coins, or None if impossible.
    coins = sorted(coins, reverse=True)
    chosen = []
    remaining = amount

    for coin in coins:
        # How many copies of this coin fit into the remaining amount
        count = remaining // coin
        chosen.extend([coin] * count)
        remaining = remaining - count * coin

    # Anything left means greedy could not pay the full amount
    if remaining == 0:
        return chosen
    else:
        return None


def activity_selection(activities):
    # Each activity is (name, start, end). Always take the one that finishes first.
    activities = sorted(activities, key=lambda e: e[2])
    selected = []
    last_finish = 0

    for event in activities:
        # Take it only if it starts after the last chosen activity ends
        if event[1] >= last_finish:
            selected.append(event)
            last_finish = event[2]
    return selected


# Sample input and output

print(greedy_coin_change([1, 5, 10, 25], 41))   # greedy works
print(greedy_coin_change([1, 3, 4], 6))         # greedy gives 3 coins, best is 3 + 3 (2 coins)
print(greedy_coin_change([5, 10], 3))           # impossible, result is None

events = [
    ("Algorithms Lab", 9, 11),
    ("Calculus Review", 10, 12),
    ("Coffee Break", 11, 12),
    ("Python Workshop", 12, 15),
    ("Study Group", 13, 14),
    ("Physics Seminar", 14, 16),
    ("DSA Presentation", 15, 17),
]
for name, start, end in activity_selection(events):
    print(name, start, end)
