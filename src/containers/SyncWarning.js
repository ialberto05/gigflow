import React from 'react';
import PropTypes from 'prop-types';
import { connect } from 'react-redux';
import { Message } from 'semantic-ui-react';
import { dismissSyncWarning } from '../actions/ui/sync';
import { isSignedIn } from 'features/user/state/User.selector';

class SyncWarning extends React.Component {
  render() {
    if (!this.props.isVisible) return null;

    return (
      <Message warning size="large" onDismiss={this.props.dismissSyncWarning}>
        <Message.Header>Local data only</Message.Header>
        <Message.Content>
          Your data is stored only in this browser and might be lost when
          browser storage is cleared. Use Settings → Data Export to keep a
          backup.
        </Message.Content>
      </Message>
    );
  }
}

SyncWarning.propTypes = {
  isVisible: PropTypes.bool
};

const mapStateToProps = state => ({
  isVisible: !isSignedIn(state) && state.ui.sync.isWarningVisible
});

export default connect(
  mapStateToProps,
  { dismissSyncWarning }
)(SyncWarning);
