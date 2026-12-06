"""Run with adb on PATH and a signed-in test account with a friend, starting at Collection."""
import os
import re
import subprocess
import time
import xml.etree.ElementTree as ET

adb = ["adb"]
if serial := os.environ.get("ANDROID_SERIAL"):
    adb.extend(["-s", serial])


def shell(*args):
    return subprocess.check_output([*adb, "shell", *args], text=True)


def controls():
    path = "/data/local/tmp/hirono-navigation.xml"
    shell("uiautomator", "dump", path)
    root = ET.fromstring(shell("cat", path))
    return [node for node in root.iter("node")
            if node.get("package") == "app.yourhirono.collection"]


def find(label, scroll=0):
    for _ in range(5):
        nodes = controls()
        for node in nodes:
            if label.casefold() in (node.get("text", "").casefold(),
                                    node.get("content-desc", "").casefold()):
                return node
        if scroll and nodes:
            width, height = map(int, re.findall(r"(\d+)x(\d+)", shell("wm", "size"))[-1])
            top, bottom = height // 3, 3 * height // 4
            start, end = (bottom, top) if scroll > 0 else (top, bottom)
            shell("input", "swipe", str(width // 2), str(start), str(width // 2), str(end), "350")
        else:
            time.sleep(0.2)
    raise AssertionError(f"Could not reach {label}")


def tap(node):
    left, top, right, bottom = map(int, re.findall(r"\d+", node.get("bounds")))
    shell("input", "tap", str((left + right) // 2), str((top + bottom) // 2))


if __name__ == "__main__":
    tap(find("Account actions"))
    tap(find("Settings"))
    tap(find("Change password"))
    find("Current password")
    tap(find("Cancel", scroll=1))
    find("Change password", scroll=-1)
    tap(find("Back to Collection", scroll=-1))
    tap(find("Account actions"))
    tap(find("Friends"))
    find("Current friends", scroll=1)
    friends = [n for n in controls() if n.get("content-desc", "").startswith("View ")
               and n.get("content-desc", "").endswith("’s collection")]
    assert friends, "Seed a visible friend in the test account"
    tap(friends[0])
    tap(find("Back to Friends"))
    tap(find("Back to Collection", scroll=-1))
    find("Account actions")
    print("Settings, friend detail and on-screen back navigation passed")
