# Windhager myComfort

Monitor a Windhager boiler (pellets, wood, gas, oil) from Gladys: temperatures, burner, alarms and operating hours, read from your myComfort gateway (RC7030) on the home network.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Windhager myComfort** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab and fill in the **gateway address** (IP of the myComfort gateway on your network), the **port** (80 by default), the **user name** and the **password** of its web interface, and the refresh interval (one minute minimum). Click **Test the connection**: the number of boilers found is shown. Then open the **Discovery** tab and add your boiler.

## Usage

Each boiler becomes one device with: boiler temperature, setpoint, boiler output (%), burner running, alarm, number of burner starts and operating time. Values are read at the interval you chose.

## Scenes and dashboards

- **Triggers**: _Burner started or stopped_ and _Boiler alarm raised or cleared_ (variables: burner state, output, alarm code).
- **Action**: _Read a boiler now_ returns the boiler temperature, the burner state and the alarm state.
- **Widget** _Boiler status_: boiler and setpoint temperatures, burner and alarm state, and a refresh button.

## Limits

- The integration talks to the gateway on your local network only (no Windhager cloud account is used) and only reads: it never changes a setting of the boiler.
- The gateway API is reverse-engineered from the community client [mycomfortclient](https://github.com/sarabanjina/mycomfortclient), tested on a BioWIN II. Other models may expose fewer values: an unavailable value is simply not published.
- Using the Windhager app can change the gateway's local password: update it here if the connection test is refused.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-windhager-mycomfort/issues).
